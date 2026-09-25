# JellyRobot

**A Tendon-Driven Robotic Jellyfish with Constrained Soft Actuation and Depth Control via Reinforcement Learning**

JellyRobot is a jellyfish-inspired underwater robot that combines a compliant body with repeatable tendon-driven actuation. Eight soft bending actuators, driven by four servomotors, deform a silicone bell to produce swimming motion. Each actuator pairs a flexible TPU substrate with discrete PLA constraints, reaching approximately 150° of bending with a near-linear relationship between tendon displacement and bending angle.

Physical experiments demonstrate upward swimming, asymmetric steering, and self-righting supported by passive mechanical trim. For closed-loop depth regulation, a reinforcement-learning policy adjusts a shared stroke amplitude once per swimming cycle. The policy is trained in simulation and transferred directly to the robot without additional policy training or fine-tuning.

Across 16 simulated initial conditions, the learned controller reduces aggregate depth RMSE from 8.31 cm to 2.83 cm compared with fixed-amplitude actuation. A representative physical deployment achieves a depth RMSE of 5.3 cm.

**Paper and code: Coming Soon.**
