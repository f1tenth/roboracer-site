RoboRacer controllers only care about one thing - go around a track really, really fast. We thought that sounded too easy. So, we gave it a ball.

For the past few weeks, my team and I have been working on getting our car to dribble the ball past obstacles and complete the fastest possible lap while staying in complete control of the ball. The rules were simple:

1. Push a tennis ball from the start to the goal.
2. Don't hit any obstacles that might be in the way.
3. Go as fast as you can without losing the ball.

![A full simulated lap animated with football aesthetics. Our car wears the number 10, every obstacle is a defender (three of them move), and at the end it scores. 82 seconds, zero fouls.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-1-720.mp4)

*A full simulated lap animated with football aesthetics. Our car wears the number 10, every obstacle is a defender (three of them move), and at the end it scores. 82 seconds, zero fouls.*

![AnCARa Messi First & Third Person Multi Capture](youtube:7QcmhOvxNqg)

*AnCARa Messi First & Third Person Multi Capture*

---

### What You'll Need:

1. A RoboRacer car with a 2D LiDAR for localization and obstacle detection.
2. A RealSense RGB-D camera on a pitched-down 3D printed mount.
3. A passive V-shaped pusher that "holds" the ball in its notch.

We went through multiple iterations of  3D printed mounts and passive pushers and found that we obtained the best results from a dovetail camera mount that's pitched 19° down and a V-shaped pusher angled at \~33° over more parabolic shaped options.

![The pushers we printed and the camera with its mount (note the dovetail setup).](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-2.jpg)

*The pushers we printed and the camera with its mount (note the dovetail setup).*

---

### Instilling Total Football:

The biggest catch to our controller is that you can only ever *push* the ball. This means that if the car brakes faster than the ball slows down on its own, the ball will simply roll away out of the notch. We found that the ball slows down at about **0.19 m/s²** while our car brakes at a much higher rate. Turning was also found to be just as bad, as when the car turns, the front of the car swings backwards relative to the ball which - to the ball - feels exactly like braking. So, we came up with a simple rule for the controller:

`braking + turning + sideways push ≤ ball's deceleration rate`

The rest of the controller is all about respecting that steep budget while driving fast. This means that the car would need 3.7m to come to a full stop if it was traveling at 1 m/s and takes 4x the lap time to complete the 63m loop (80 s) around the track than it would've taken without the ball (20 s). So, it's the ball that sets the lap time and not the car.

![The overall architecture of the controller with the inputs and outputs.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-3.jpg)

*The overall architecture of the controller with the inputs and outputs.*

The brain can be split into 3 layers:

1. The path planner that plan's the ball's path.
2. The obstacle-aware MPC that drives the car.
3. The safety filter that avoids collisions.

As the car is behind the ball pushing it, we need to plan where the ball must go instead. So, the path planner first searches over a grid and picks the side of each obstacle to pass from while keeping the car's body clear of the obstacle and the track's walls (and making sure that its not changing its mind every 25 ms). Next, an optimizer smooths out the path while making sure that none of the dodges are sharper than the held ball allows us.

The Frenet frame model predictive controller then looks 2 seconds ahead and picks the steering and speed values that follow the plan best. The large cost function has the ball's budget directly built into it so it doesn't allow the car to brake or turn harder than the ball can follow while staying clear of the obstacles that were detected in its path - all within the span of 13 to 17 ms.

Finally, the safety filter looks at where the MPC says the car is going and checks if the car can stop *politely* (i.e., without having the ball go haywire). If yes, it brakes at the ball's pace while keeping contact with the ball. Else, it slams the brake since losing the ball beats collision with an obstacle.

The gifs below show how the updated controller plays out against the original one for the same scenario with the same obstacles (ours weaves past the defenders while the original controller is unable to avoid them).

![Ours: weaves past 5 defenders, no contact.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-4-720.mp4)

*Ours: weaves past 5 defenders, no contact.*

![The original controller: straight into the first one.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-5-720.mp4)

*The original controller: straight into the first one.*

---

### The Temptation Of The Long Ball

After meddling with the controller until it worked extremely well (near to zero ball loss or collisions), we were still unhappy with how long it took for the ball to make its way across the track when we had a revelation: a ball rolling on its own would slow down more gently than our controller does (since we keep a lot of safety margin). So, theoretically, it could be faster to just let go of - aka **kick** - the ball while letting the car brake at its own limit and then recover the ball again (like after a sharp turn).

Before each corner (identified by curvature), the planner tries a bunch of release points, speeds, and simulated noise to check if its clearly faster to kick the ball than dribbling it past the corner and if we're able to catch the ball again at least 70% of the time. To make sure that the car only kicks when it's confident, we added a 15 second penalty for every missed catch.

While we were able to prove that kicking is *faster* than dribbling around corners and improves lap times (by 0.9-6.0 s) across various F1 circuits, we never went through with implementing it on the real car because of various sim-to-real gaps that were identified:

1. Every wall in Levine has a vastly different wall friction coefficient.
2. The solenoid-based kicker would also have to model command delay.
3. The kick is easy, the re-catch is what matters - and this is extremely hard.

![A solenoid kick: fire, chase, catch it again.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-6-448.mp4)

*A solenoid kick: fire, chase, catch it again.*

![An early kick that didn't: the wall sends the ball back.](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-7-448.mp4)

*An early kick that didn't: the wall sends the ball back.*

---

### Everything That Went Wrong

Of course, it's not a RoboRacer project if nothing ever went wrong. Over here, we highlight a handful of issues we ran into and how we solved them:

1. **The ball's deceleration rate changed daily:** Any changes to the floor surface - such as it being cleaned or polished - would lead to a pretty dramatic change in the ball's deceleration rate which would then heavily impact the controller's decisions. Our fix for this wasn't very glamorous but it was practical given the timeline: we averaged the rate from various days and took 70% of that to ensure that the ball never leaves the scoop while trading it off for the best possible time we could achieve.
2. **Our detector saw balls everywhere:** It would "see" the ball on doors, walls, and the speckle on the floor - if it was even vaguely yellow, it would categorize it as a ball. So, we decided to move away from an HSV-based ball detector to a LAB-based detector which also took into account the depth and dimension of the ball to verify if it was above the ground. This dropped our FPR to 0 while pushing the TPR to almost 100%.
3. **The LiDAR saw our own ball as an obstacle:** All the added weight to the front of the car (like the V-pusher) caused the car to pitch downwards a little, resulting in the rays not being parallel to the ground and thus being able to spot the ball if it was over 3m away. We fixed it by ignoring scan points around the ball especially if the obstacle was shaped like a ball.
4. **The camera did not stay at 19°:** The mount was designed in a way that it could easily slip on top of the LiDAR and hold the camera at a 19° angle so that it's able to see 4m in front of it and see that the pusher is in contact with the ball (56cm). However, the added weight and vibrations would change the actual angle the camera was tilted at. So, we updated the car's rear wheel suspension to keep the car's base parallel to the ground and have a running track of the actual height and roll-pitch of the camera (through RANSAC) so that pose changes could be dynamically updated.
5. **ROS starved our controller:** The callbacks were blocking each other which also resulted in the /drive commands dropping from 20 Hz to about 10 Hz. We used a different executor and a separate planner thread to fix it. By changing to rclpy's EventsExecutor, we were able to avoid starvation which was occurring due to the particle filter and LiDAR scan fighting for Python's GIL. By moving the DP+QP obstacle avoidance planner to a separate thread, the MPC doesn't have to wait for the planner to finish and can keep running inside the 50 ms control tick with the older path.

![Our old HSV-based detector (left) compared to our new LAB-based detector (right).](/media/news/news-ancara-messi-f1tenth-meets-rocket-league-8-968.mp4)

*Our old HSV-based detector (left) compared to our new LAB-based detector (right).*

---

### Did It Work?

We simulated the controller across 23 different F1 circuits and the car never crashed into an obstacle while being in complete control of the ball. We also simulated 95 obstacle scenarios in the Levine corridor that we ran the real car in, and observed an **89% success rate** with **0 collisions** where the only failures came from obstacles that were extremely close to each other along either sides of the track, compared to **31% success rate** on the original controller which collided with obstacles **62 times**. We also ran multiple closed laps with the LiDAR detecting the obstacles and the original controller could finish the lap **only 1 time out of 11 tries** compared to our controller's **perfect 11/11**.

The real car never hit anything in its final 8 runs. While it still lost the ball 3 times (mostly due to uneven / slanted surfaces near corners), none of those were major losses and were easily recovered by the car. When we checked the logs, the ball almost never left the notch while the car stayed inside the ball's budget indicating that the constraints were right and that the losses were the result of us not respecting them.

During our ablation study, we found out that the ball constraint was the  most important aspect of this controller, without which the car was only able to finish 1 out of 11 laps. This was followed by the MPC which resulted in only 5 successful laps when it was replaced with a Stanley controller showing that a controller that respects these constraints is just as crucial. The path planner and safety filter were both found to be crucial components as well, where removing the first resulted in 3 laps being incomplete while removing the latter resulted in 2 laps being incomplete but with 3 collisions.

![AnCARa Messi Full Laps Multi Capture!](youtube:BAKBhK9RCoQ)

*AnCARa Messi Full Laps Multi Capture!*

![AnCARa Messi Fast Obstacle Lap Capture!](youtube:0XGzXq4k7kc)

*AnCARa Messi Fast Obstacle Lap Capture!*

---

### What's Next?

There are still a lot of things left before this becomes a real rocket league car:

1. **An active roller dribbler:** Like the ones used by the robots in RoboCup would very likely provide a massive boost in the last times as they allow the car to *pull* the ball back, which would result in a larger budget for turns and obstacle avoidances.
2. **A real solenoid kicker:** By physically implementing the kicking mechanism along with the delay modeling, we can see how much better it performs in real-life and see what are some other sim-to-real gaps that we might've missed out on.
3. **Velocity estimates for obstacles:** Soccer is not a static game, the controller will need to take dynamic obstacles into account and be sure that it doesn't collide with them and lose the ball. By adding velocity estimates for the LiDAR detected obstacles, we can bring AnCARa Messi a step closer to dribbling the way its namesake does: always one step ahead of the defense.

![Obviously.](youtube:K7ylwMki3mw)

*Obviously.*

---

### Proud Presenters Of Team 7

1. Aniruddah Manikandan ([maniani\@grasp.upenn.edu)](mailto:maniani@grasp.upenn.edu) Github: [\@SLATG](https://github.com/SLATG)
2. Frank Fang ([truares\@engineering.upenn.edu)](mailto:truares@engineering.upenn.edu) Github: [\@TruAres](https://github.com/TruAres)
3. James Xie ([xie10\@engineering.upenn.edu)](mailto:xie10@engineering.upenn.edu) Github: [\@James-Xie07](https://github.com/James-Xie07)
4. Lubha Churiwala ([lubha\@engineering.upenn.edu)](mailto:lubha@engineering.upenn.edu) Github: [\@LubhaC](https://github.com/LubhaC)
