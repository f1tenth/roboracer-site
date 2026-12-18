**I. Design Choices** 

We added the following features to our final race 3 controller building off of our vanilla MPPI implementation.

**i) Increased Control at High Speeds**

Reflecting from race 2, our team sought to improve our MPPI implementation to increase control at higher speeds and tight corners. We changed our race 2 controller by adding understeer as a parameter in the kinematic bicycle model for more realistic trajectory estimation. We also implemented better grip calculation featuring a friction cost within a circle for better braking control, which reduced our car’s deviation from the raceline and made it stable at fast corners and tight hairpins.

**ii) Improved Obstacle Avoidance**

We also wanted our MPPI controller to have better obstacle avoidance. We noticed that sometimes the MPPI’s average of the samples ended up choosing an unsafe path. For example, if half of the samples went left around an obstacle and the other half went right, the set trajectory the car would drive would be straight in the middle, leading to a collision with the obstacle. As such, if we found the averaged plan came within a safe\_gap threshold when compared to the Lidar readings for obstacles or the wall, the car drives the clear sample with the lowest cost instead.

To turn safely around corners, we cap the speed based on the length of the arc the controllers believe it has space to drive in based on LiDAR scans. This slows our car down for blind corners and for obstacles.

Our race 2 controller tracked a time-indexed trajectory, where falling behind the schedule calculated based on the waypoint speed and time passed is a cost, which led to poor obstacle avoidance performance. We changed it so that cost measures the lateral error to the nearest waypoint with no timestamp. Therefore, falling behind the estimated waypoint schedule does not cost the trajectory, and slowing for an obstacle or a car ahead is not penalized heavily. Although these changes greatly improved our obstacle avoidance performance, they have contributed to slower speeds and longer lap times.

**iii) Using RL to Tune Parameters**\
We obtained some of our MPPI parameters for our race from our final project, which uses RL to tune the parameters of MPPI. Namely, the temperature λ = 0.05, acceleration noise (1.0), and steering noise (0.05 rad) were found by RL in simulation. When tested while working on the final project, changing these parameters decreased a simulated Levine lap from 22.1 to 18.6 s. 

**II. Tuning for the Race Day**

We tested multiple different racelines from our custom raceline editor, which has the capability to generate centerlines, optimal curvature racelines, and custom racelines with splines. Each of these racelines can be configured with parameters such as max speed, lateral acceleration, acceleration and braking properties, and friction circles, so a generated waypoint CSV file will include plenty of information for the car to follow around a track. The optimal curvature racelines were too close to the barriers of the track, so we used custom racelines that were safer, but the initial iterations were too tight at the hairpins for the car to realistically take, so we made some adjustments after testing and came to a good raceline to follow. We then varied values of the lateral acceleration and observed which condition our car performed the best under, stepping through 1 m/s^2 of lateral acceleration per test on the same raceline with a top speed of 5 m/s. From testing, we decided that the car could handle the largest tested value of lateral acceleration of 4 m/s^2 without slipping at the turns. 

**III. Further Improvements**

Throughout the races that we competed in, our car was very stable around the entire track. However, we did not retune our VESC from a max speed of 5 m/s, which led to other teams overtaking us on the long straight as they were faster than us. Therefore, it would be beneficial to increase the VESC top speed and conduct more tests with faster racelines to see if the car can still maintain its stable control performance.

Additionally, we did not include any logic for overtaking, so the potential overtaking that would have been done during the race would have come from our obstacle avoidance logic instead. The first step would be to improve our obstacle detection from LiDAR scans by creating a dynamic, semantic map for tracking cars and other dynamic obstacles while using an occupancy grid for static obstacles like walls. Then, we can implement different trajectory planning logic to determine the best path and opportunity for overtaking during the race.
