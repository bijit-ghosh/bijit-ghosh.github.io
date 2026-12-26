#!/usr/bin/env python3
"""Synthetic substitute-or-stay drill. Python 3.9+, stdlib only; no model calls.
Compare three intentionally authored implementations against an external contract.
No real inventory, network calls, credentials, or production operations.
"""
import json
from copy import deepcopy

class Incumbent:
    def __init__(self, capacity=10, records=None):
        self.capacity = capacity
        self.records = deepcopy(records or {})

    @property
    def available(self):
        return self.capacity - sum(r["qty"] for r in self.records.values()
                                   if r["status"] == "reserved")

    def reserve(self, key, qty):
        if type(qty) is not int or qty <= 0:
            return "invalid"
        if key in self.records:
            r = self.records[key]
            return r["status"] if r["qty"] == qty else "conflict"
        if qty > self.available:
            return "insufficient"
        self.records[key] = {"qty": qty, "status": "reserved"}
        return "reserved"

    def cancel(self, key):
        if key not in self.records:
            return "missing"
        self.records[key]["status"] = "canceled"
        return "canceled"

    def export(self):
        return {"capacity": self.capacity, "records": deepcopy(self.records)}

    @classmethod
    def restore(cls, state):
        return cls(state["capacity"], state["records"])


class FeatureClone:
    """Deliberately incomplete: visible operations, no durable semantics."""
    def __init__(self, capacity=10):
        self.free = capacity
        self.reservations = {}

    @property
    def available(self):
        return self.free

    def reserve(self, key, qty):
        if type(qty) is not int or qty <= 0:
            return "invalid"
        if qty > self.free:
            return "insufficient"
        self.free -= qty
        self.reservations[key] = qty
        return "reserved"

    def cancel(self, key):
        if key not in self.reservations:
            return "missing"
        self.free += self.reservations.pop(key)
        return "canceled"

    def export(self):
        # A balance is not a complete history.
        return {"capacity": self.free, "records": {}}

    @classmethod
    def restore(cls, state):
        active = sum(r["qty"] for r in state["records"].values()
                     if r["status"] == "reserved")
        return cls(state["capacity"] - active)


class EventCandidate:
    """Alternative internal representation: replayable reservation events."""
    def __init__(self, capacity=10, events=None):
        self.capacity = capacity
        self.events = list(events or [])

    def _reduce(self):
        records = {}
        for kind, key, qty in self.events:
            if kind == "reserve":
                records[key] = {"qty": qty, "status": "reserved"}
            elif kind == "cancel":
                records[key]["status"] = "canceled"
        return records

    @property
    def available(self):
        return self.capacity - sum(r["qty"] for r in self._reduce().values()
                                   if r["status"] == "reserved")

    def reserve(self, key, qty):
        if type(qty) is not int or qty <= 0:
            return "invalid"
        r = self._reduce().get(key)
        if r is not None:
            if r["qty"] != qty:
                return "conflict"
            return r["status"]
        if self.available < qty:
            return "insufficient"
        self.events.append(("reserve", key, qty))
        return "reserved"

    def cancel(self, key):
        r = self._reduce().get(key)
        if r is None:
            return "missing"
        if r["status"] == "reserved":
            self.events.append(("cancel", key, r["qty"]))
        return "canceled"

    def export(self):
        return {"capacity": self.capacity, "records": self._reduce()}

    @classmethod
    def restore(cls, state):
        events = []
        for key, r in sorted(state["records"].items()):
            events.append(("reserve", key, r["qty"]))
            if r["status"] == "canceled":
                events.append(("cancel", key, r["qty"]))
        return cls(state["capacity"], events)


def feature_reserve(cls):
    s = cls()
    return s.reserve("A", 3) == "reserved" and s.available == 7

def feature_cancel(cls):
    s = cls()
    s.reserve("A", 3)
    return s.cancel("A") == "canceled" and s.available == 10

def duplicate_retry(cls):
    s = cls()
    s.reserve("A", 3)
    return s.reserve("A", 3) == "reserved" and s.available == 7

def changed_payload(cls):
    s = cls()
    s.reserve("A", 3)
    return s.reserve("A", 4) == "conflict" and s.available == 7

def insufficient(cls):
    s = cls()
    return s.reserve("A", 11) == "insufficient" and s.available == 10

def invalid_quantity(cls):
    s = cls()
    return s.reserve("A", -2) == "invalid" and s.available == 10

def cancel_retry(cls):
    s = cls()
    s.reserve("A", 3)
    s.cancel("A")
    return s.cancel("A") == "canceled" and s.available == 10

def seeded_incumbent():
    s = Incumbent()
    s.reserve("A", 3)
    s.reserve("B", 2)
    s.cancel("B")
    return s

def transfer_history(cls):
    s = cls.restore(seeded_incumbent().export())
    return (s.available == 7 and s.reserve("A", 3) == "reserved"
            and s.reserve("B", 2) == "canceled" and s.available == 7)

def rollback_after_write(cls):
    s = cls.restore(seeded_incumbent().export())
    if s.reserve("C", 2) != "reserved":
        return False
    old = Incumbent.restore(s.export())
    return (old.available == 5 and old.reserve("C", 2) == "reserved"
            and old.reserve("A", 3) == "reserved"
            and old.reserve("B", 2) == "canceled" and old.available == 5)

CASES = [
    ("Reserve 3 units", "feature", feature_reserve),
    ("Cancel reservation", "feature", feature_cancel),
    ("Duplicate retry", "contract", duplicate_retry),
    ("Changed retry payload", "contract", changed_payload),
    ("Insufficient inventory", "contract", insufficient),
    ("Invalid quantity", "contract", invalid_quantity),
    ("Repeat cancellation", "contract", cancel_retry),
    ("Transfer prior history", "contract", transfer_history),
    ("Rollback after new write", "contract", rollback_after_write),
]

def main():
    classes = [Incumbent, FeatureClone, EventCandidate]
    results = []
    for name, scope, test in CASES:
        row = {"case": name, "scope": scope}
        for cls in classes:
            row[cls.__name__] = bool(test(cls))
        results.append(row)
    report = {"cases": results, "totals": {}}
    for cls in classes:
        report["totals"][cls.__name__] = {
            scope: sum(row[cls.__name__] for row in results if row["scope"] == scope)
            for scope in ("feature", "contract")
        }
    print(json.dumps(report, indent=2))
    assert report["totals"] == {
        "Incumbent": {"feature": 2, "contract": 7},
        "FeatureClone": {"feature": 2, "contract": 2},
        "EventCandidate": {"feature": 2, "contract": 7},
    }

if __name__ == "__main__":
    main()
