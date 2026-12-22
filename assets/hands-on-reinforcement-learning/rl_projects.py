"""Optional Gymnasium projects. Install gymnasium, stable-baselines3, and torch."""
import argparse

def main():
    import gymnasium as gym
    from stable_baselines3 import DQN, PPO, SAC
    from stable_baselines3.common.evaluation import evaluate_policy
    from stable_baselines3.common.monitor import Monitor

    parser = argparse.ArgumentParser()
    parser.add_argument("project", choices=["cartpole", "lander", "pendulum", "walker"])
    parser.add_argument("--steps", type=int, default=30_000)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--log-dir")
    args = parser.parse_args()
    project = {
        "cartpole": (PPO, "CartPole-v1"),
        "lander": (DQN, "LunarLander-v3"),
        "pendulum": (SAC, "Pendulum-v1"),
        "walker": (PPO, "BipedalWalker-v3"),
    }
    algorithm, name = project[args.project]
    training = Monitor(gym.make(name))
    evaluation = Monitor(gym.make(name))
    try:
        model = algorithm("MlpPolicy", training, seed=args.seed, device="cpu", tensorboard_log=args.log_dir)
        model.learn(total_timesteps=args.steps)
        evaluation.reset(seed=args.seed + 10_000)
        mean, std = evaluate_policy(model, evaluation, n_eval_episodes=20, deterministic=True)
        print({"environment": name, "training_seed": args.seed, "evaluated_episodes": 20,
               "steps": model.num_timesteps, "return_mean": mean, "return_std": std})
    finally:
        evaluation.close()
        training.close()

if __name__ == "__main__":
    main()
