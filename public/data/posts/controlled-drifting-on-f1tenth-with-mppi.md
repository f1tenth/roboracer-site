## Why Did We Choose Controlled Drifting?

This course is made up of three races. In the first two races, our results were quite good, but there was still room for improvement. We found that we could not raise our speed much, because once we drove faster, the car would fall into a drift and crash into the track. To do better in the races, we wanted to study controllable drifting, so that when we drive at high speed in a race, even if the car drifts, we can still keep it under control.

## How Did We Achieve It?

First, we built a new Extended Kalman Filter (EKF) that fuses the LiDAR, the IMU and the wheel speed. This EKF is not only very accurate, but can also output the sideslip angle and other states we need to control a drift. With it, we had the state information that controllable drifting needs.

![Residual Model](/media/news/news-controlled-drifting-on-f1tenth-with-mppi-1.webp)

We also used the Fiala tire model. Compared with the simple bicycle model, this model takes the car's sideslip and lateral velocity into account. In addition, we collected a large amount of data on the real car, from low speed to high speed, with drifts in different directions. This data was used to train a residual learning model, which can largely make up for where the classical physics model does not predict well. At this point, we not only had accurate EKF output, but also accurate model predictions. So all of this work laid the foundation for MPPI to work properly.

Finally, we used MPPI to control the car's drift. The main weights are sideslip angle tracking, lateral deviation, speed tracking and wheel speed tracking. The weight on sideslip angle tracking is large, because holding the sideslip angle is the main goal of drifting. Lateral deviation and speed tracking make sure that the car does not leave the path while drifting, and does not avoid the drift by slowing down. Wheel speed tracking makes the driven wheels spin faster than the ground, so that the rear wheels lose grip and the rear of the car slides out. This is how we use the motor current to control the drift. That's right, we used current control instead of speed control.

## Results

We successfully achieved controllable drifting. At different speeds and with different target sideslip angles, the controller can still follow the target trajectory stably while drifting. The error is within a range we can accept.

![Complex Trajectory](/media/news/news-controlled-drifting-on-f1tenth-with-mppi-2.webp)

![Different speeds and target angles](/media/news/news-controlled-drifting-on-f1tenth-with-mppi-3.webp)

The research on this project also helped us in the final race. During the race, if the car started to drift, our controller could better control the car's attitude and recover from the drift more quickly.

## Demo

![Circle and Eight](youtube:C73NPrqdCQ4)

![Drifting](youtube:Ne6g01Y9Dz0)

![Different speeds and target angles](youtube:58CwWZllUXk)
