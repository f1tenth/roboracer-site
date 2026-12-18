For our 3rd and final race in ESE 6150: Roboracer, we were tasked to race against other cars simultaneously. This added a layer of complexity to our controller implementation where we had to be able to avoid and overtake other opponents.

We used the UNICORN racing stack as the base of our implementation ([https\://github.com/HMCL-UNIST/unicorn-racing-stack](https://github.com/HMCL-UNIST/unicorn-racing-stack)) because it had already evidenced an architecture able to race against other cars by winning the ICRA 2026 Roboracer Grand Prix. Furthermore, it was also based on ROS2 Jazzy which led us to believe that the integration of the code to our own racing stack would be straightforward.

Our intended racing strategy was then to follow an optimized racing line with pure pursuit. We detected opponents using LiDAR, using Gaussian Process Regression to predict how they would continue driving. We then would overtake using a lane-change planner if we were in the long straight of our track, otherwise we would trail the opponent car until we had an opportunity to overtake.

We did have to implement significant modifications to the base to properly adapt it to our car. First, we had to substitute the LiDAR driver for our own SICK LiDAR, we recalibrated the steering and motor parameters, reset the relative position of the LiDAR on the car and resolved small issues with the VESC serial communications. We also improved the localization by fusing the IMU gyroscope measurements into the particle filter, which allowed us to reject heading corrections that disagreed significantly with the gyroscope measurements, and accounted for the delay of the measurements in the EKF that performed sensor fusion. Additionally, we improved the opponent detection and tracking by filtering LiDAR reflections from our car and using the actual measured timestamps of the LiDAR to estimate the velocity of the opponent, since the UNICORN stack assumed constant 40 Hz measurements. Finally, we substituted their implementation of Pure Pursuit with the one we implemented and tuned for race 1.

![Our race code working in simulation](youtube:R610cojzNO8)

*Our race code working in simulation*

Unfortunately, on the final race day, we experienced connectivity issues that greatly limited our ability to race. We were able to successfully complete a lap and avoid obstacles, but our car kept disconnecting from the laptop where we would launch start and localization commands. Up until the final race, we had been connecting the car and laptop using a mobile hotspot. However, it seems like on the final race day, many other teams were also using mobile hotspots. We believe that as a result our own hotspot suffered from interference and bandwidth congestion, and the range of our connection was severely compromised. In the future, we would like to explore more robust wireless connections, and whether generating the hotspot from our laptop would make the link more reliable instead of relying on a phone.

![Despite the challenges faced, here is a short video of our car in the final race!](youtube:mse1wtaFfPk)

*Despite the challenges faced, here is a short video of our car in the final race!*
