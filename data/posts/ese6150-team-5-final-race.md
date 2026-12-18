### **Algorithm and Implementation**

For our final project, my team and I decided to adapt our previous race code, which implemented MPPI for reactive obstacle avoidance, to perform a maneuver known as a switchback. Because our opponents were racing with the same hardware, it was often difficult to overtake cars on straights because we would all be maintaining similar top speeds. We designed an algorithm for cars that entered corners optimally; because their speed going into the corner was high, they would have to take the early apex and exit with a lower speed, allowing us to take the late apex and cut into the inner raceline and overtake on the following straight.

The main implementation was a race “tactician” module, which toggled between three modes: free, follow and switchback. When racing an opponent car, the default mode would be “follow” until we detected that the opponent had fulfilled the required early apex conditions, where the tactician would swap to the “switchback” raceline. 

![Tactician module enabling switchback in simulation](youtube:O2ny2P-1fSI)

*Tactician module in simulation*

To estimate our pose, we used a particle filter, which, combined with the onboard proprioceptive signals from the IMU and odometry using a Kalman filter, enabled us to also estimate the opponent position and velocity by looking at the difference between our LIDAR scan and known map geometry.

![Real-world algorithm performance](youtube:t1j4dDO5QIw)

*Real world algorithm performance*

### **Issues and Race Day fixes**

We implemented this code for the final race, but had to alter several aspects of the code to make it viable for race day. One key issue was that our algorithm was too passive, and refused to perform the switchback maneuver even when the opportunity presented itself, instead opting for safely following the opponent car. Moreover, because of the racetrack geometry, the switchback was only possible in a few corners. Combined with the required switchback conditions (opponent car moving at 0.7-0.9x ego car speed, taking early apex with maximum actuator effort), the algorithm rarely ever deduced that the switchback maneuver was safe enough, which hurt our performance.

From the algorithmic side of things, we experienced heavy latency that we didn’t predict for in simulation. Between evaluating the ego car’s pose, getting commands from the MPPI controller, publishing to the drive topic, and finally actuating the given command, we calculated a latency of 250ms, which, at the speed we were running, created a discrepancy of about 2 meters between our true and estimated pose. After matching the latency in sim, we implemented latency correction to our algorithm by propagating our position forward by the measured latency timestep. This decreased the estimation but couldn’t completely negate it, and this issue became apparent at higher speeds, when we would overshoot a turn near the end of the straight section.

Moreover, the LIDAR ran at 15Hz, making the pose estimates sparse; we used odometry to densify the pose updates, but there was still an error we could not correct for. Our model for the opponent cars was also relatively simple, interpolating linearly between estimates to “guess” where the cars were going. Combined with sparse LIDAR updates, these estimates only worked well for slower, predictable cars, but struggles to avoid collisions with opponent cars that moved quickly and erratically. This issue was also evident when trying to avoid dynamic obstacles that moved in a curved path. 

Overall, though, on a track with no opponents, the controller performed with remarkable stability, allowing us to race at a maximum speed of 9m/s on the straights with minimal oscillation. These speeds weren’t viable on race day for the previously listed reasons, but we did manage to reach speeds of 7m/s when the straight was clear. This allowed us to place first in our bracket several matches in a row, with our win streak only breaking when our localization failed due to an on-track collision.

**Race Day performance**

For our very first race, we placed last, which demoted us to the lower bracket. This result was a combination of two issues; firstly, our car struggled to localize correctly as the indents on the straight of the track were flattened, and secondly, we forgot to remove a speed/acceleration cap we added during testing. After tweaking our algorithm and removing the speed cap, we proceeded to place first in almost every lower bracket race. However, in the lower bracket finals, despite our consistent top performance, our algorithm's hesitation to overtake ultimately cost us a top four position. Starting the day off as dead last when we knew our car was capable of more was disappointing, but managing to claw our way back to fifth place was extremely rewarding to watch.

![Team 5 holding their car after race day](/media/news/news-ese6150-team-5-final-race-1.webp)

*Team 5 Group Photo*
