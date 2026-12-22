"""Small CPU labs for Hands-On Reinforcement Learning. Simulator extras are optional."""
import argparse
import math
import random
import statistics


def bandit(seed, steps=1000, epsilon=0.1):
    rng = random.Random(seed)
    counts, estimates = [0, 0], [0.0, 0.0]
    regret = 0.0
    for _ in range(steps):
        action = rng.randrange(2) if rng.random() < epsilon else max(range(2), key=estimates.__getitem__)
        reward = rng.randint(1, (4, 6)[action])
        counts[action] += 1
        estimates[action] += (reward - estimates[action]) / counts[action]
        regret += 3.5 - (2.5, 3.5)[action]
    assert sum(counts) == steps
    return counts, estimates, regret


def line_world(gamma=0.9):
    """Five positions with terminal rewards at the two ends."""
    values = [0.0] * 5
    for _ in range(100):
        previous = values.copy()
        for state in range(1, 4):
            neighbors = (state - 1, state + 1)
            values[state] = max(
                (-1 if dest == 0 else 1 if dest == 4 else 0) + gamma * previous[dest]
                for dest in neighbors
            )
    assert all(math.isclose(values[i], gamma ** (3 - i)) for i in (1, 2, 3))
    return values


def gae(rewards, values, next_values, terminated, truncated, gamma=0.99, lam=0.95):
    advantages = []
    future = 0.0
    for r, v, next_v, end, cap in reversed(
        list(zip(rewards, values, next_values, terminated, truncated, strict=True))
    ):
        error = r + gamma * (0.0 if end else next_v) - v
        future = error + gamma * lam * (0.0 if end or cap else future)
        advantages.append(future)
    return advantages[::-1]


def ppo_term(ratio, advantage, clip=0.2):
    clipped = min(1 + clip, max(1 - clip, ratio))
    return min(ratio * advantage, clipped * advantage)


def group_advantages(rewards):
    mean, scale = statistics.mean(rewards), statistics.pstdev(rewards)
    return [(r - mean) / scale if scale else 0.0 for r in rewards]


def dpo_loss(policy_log_odds, reference_log_odds, beta=0.1):
    x = -beta * (policy_log_odds - reference_log_odds)
    return max(0.0, x) + math.log1p(math.exp(-abs(x)))


def kl(p, q):
    terms = []
    for pi, qi in zip(p, q, strict=True):
        if pi > 0 and qi == 0:
            return math.inf
        if pi > 0:
            terms.append(pi * math.log(pi / qi))
    return sum(terms)


def core():
    print("Bandit pulls, estimates, expected regret:", bandit(0))
    print("Line world:", line_world())
    terminal = gae([1], [0], [10], [True], [False])
    capped = gae([1], [0], [10], [False], [True])
    assert terminal == [1.0] and math.isclose(capped[0], 10.9)
    assert math.isclose(ppo_term(1.3, 1), 1.2) and math.isclose(ppo_term(0.7, -1), -0.8)
    print("PPO for positive/negative advantages:", [(r, ppo_term(r, 1), ppo_term(r, -1)) for r in (.7, 1, 1.3)])
    print("GRPO, two passes in eight:", group_advantages([1, 1, 0, 0, 0, 0, 0, 0]))
    assert group_advantages([0, 0]) == [0, 0]
    assert dpo_loss(2, 0) < dpo_loss(0, 0)
    p, q = (.8, .2), (.5, .5)
    print("KL directions:", kl(p, q), kl(q, p))
    assert kl(p, (1, 0)) == math.inf and not math.isclose(kl(p, q), kl(q, p))


def cartpole(steps):
    import gymnasium as gym
    from stable_baselines3 import PPO
    from stable_baselines3.common.evaluation import evaluate_policy
    training = gym.make("CartPole-v1")
    evaluation = gym.make("CartPole-v1")
    try:
        model = PPO("MlpPolicy", training, seed=0, device="cpu")
        model.learn(total_timesteps=steps)
        evaluation.reset(seed=17)
        print("Evaluation return and standard deviation:", evaluate_policy(model, evaluation, n_eval_episodes=10))
    finally:
        evaluation.close()
        training.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cartpole", action="store_true")
    parser.add_argument("--steps", type=int, default=30_000)
    options = parser.parse_args()
    cartpole(options.steps) if options.cartpole else core()
