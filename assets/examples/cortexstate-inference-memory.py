"""Synthetic CortexState memory lifecycle; no model or inference service is called.
Install CortexState, then run: python cortexstate-inference-memory.py
Verified against CortexState commit 8524b75fc8af64b400cc79ba7159d2febb2c043a.
"""
import json
import tempfile
from pathlib import Path
from cortexstate import Memory, Scope, NotFound


def main():
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "inference-memory.db"
        memory = Memory(path)
        scope = Scope("platform-team", "service-owner", "inference-agent")
        metadata = {"runtime": "v1", "source": "synthetic:incident-17"}
        fact = memory.add(
            "Runtime v1 recovery: reduce batch size after the memory-pressure check.",
            scope=scope, metadata=metadata, idempotency_key="incident-17",
        )
        retry = memory.add(fact["text"], scope=scope, metadata=metadata,
                           idempotency_key="incident-17")
        assert retry["id"] == fact["id"]
        later_run = Memory(path)
        matches = later_run.search("runtime recovery", scope=scope,
                                   metadata={"runtime": "v1"})
        assert matches and matches[0]["id"] == fact["id"]
        assert later_run.get(fact["id"], scope=scope)["metadata"]["source"] == "synthetic:incident-17"
        assert later_run.search("runtime recovery", scope=scope,
                                metadata={"runtime": "v2"}) == []
        other_tenant = Scope("other-team", "service-owner", "inference-agent")
        assert later_run.search("runtime recovery", scope=other_tenant) == []
        corrected = later_run.update(
            fact["id"],
            "Runtime v1 workaround withdrawn after review; revalidate before reuse.",
            scope=scope, expected_revision=fact["revision"], metadata=metadata,
        )
        assert corrected["revision"] == 2
        assert len(later_run.history(fact["id"], scope=scope)) == 2
        later_run.delete(fact["id"], scope=scope, expected_revision=2)
        assert later_run.search("runtime recovery", scope=scope) == []
        try:
            later_run.history(fact["id"], scope=scope)
        except NotFound:
            pass
        else:
            raise AssertionError("Deleted history remained accessible")
        print(json.dumps({
            "synthetic_lifecycle": {
                "retry_deduplication": "passed",
                "persistence_and_source_reference": "passed",
                "explicit_runtime_filter": "passed",
                "tenant_isolation": "passed",
                "correction_and_revision_history": "passed",
                "deletion_and_history_removal": "passed",
            },
            "model_calls": 0,
            "scope": "Memory mechanics only; no agent-quality or infrastructure benchmark.",
        }, indent=2))


if __name__ == "__main__":
    main()
