There aren't many courses where you get academic credit for racing cars inside a university building. RoboRacer happens to be one of them. But how do you get a car to find its own way around a track, negotiate tight corners and overtake its opponents, all without a human behind the wheel?

Much like other robotic control problems, autonomous racing can be broken down into three stages: **Sense, Plan, and Act**. The car needs to know where it is and what surrounds it (Sense), decide where to go next (Plan), and work out the steering and speed commands needed to get there (Act). This process repeats throughout the race in a continuous feedback loop. Here's a hand-drawn illustration to *drive* home the point.

![The autonomy stack used for our final race.](/media/news/news-beyond-the-raceline-autonomous-racing-with-mpc-and-dynamic-o-1.webp)

*Sense, Plan, Act*

With this framework in mind, let's dive into the racing stack and strategy we employed for our race.

## **A Sense of Direction - Localization and Perception**

We spent the week preceding the race practising on the track laid out in Houston Hall's Bodek Lounge. With its serpentine layout and tight turns, the track was considerably more daunting than those of our previous races.

We constructed an occupancy map using SLAM and used a particle filter to localize the car. To distinguish opponents from track walls, we filtered LiDAR readings against this map and grouped the remaining points into clusters. A constant-velocity Kalman filter tracked these clusters across successive scans, allowing us to distinguish stationary obstacles from moving opponents and predict their motion.

## **The Art of Taking a Turn - Raceline Optimization and Overtaking**

Anyone familiar with motorsport knows that the shortest path around a track is not necessarily the fastest. Using TU Munich's open-source race-trajectory optimization toolbox, we generated a minimum-curvature raceline and experimented with several variants on hardware, trading faster cornering against enough clearance from the walls.

Having an optimized racing line is all well and good until another car happens to be on it. Our local planner generated candidate overtaking manoeuvres through smooth lateral offsets from the raceline, evaluating them for track clearance, curvature, predicted collisions and traversal time. When no feasible overtaking path was available, the car slowed down to follow its opponent.

## **Not-So-Smooth Operator - Model Predictive Control**

We used a kinematic bicycle model to describe the dynamics of our car. By linearizing this model along a nominal predicted trajectory, we formulated a linear time-varying MPC problem, which we solved using OSQP. With a prediction horizon of 0.75s, our objective penalized tracking errors, large control inputs and abrupt steering changes.

While steering commands came from MPC, speed commands were derived from a separate velocity profile accounting for curvature, braking and acceleration limits. We also compensated for actuation latency by propagating the estimated vehicle pose 0.2s forward before solving the optimization problem.

![First-person view of our autonomous race car, captured using an onboard GoPro.](youtube:gXSzNHEXhfA)

*A driver's-eye view (minus the driver)*

## **A Series of Unfortunate Turns - Race performance and failure analysis**

On raceday, we finished second and first in our first two races, and made it to round 4, but unfortunately, our controller disconnected midway through the second lap, leaving us two laps behind the third-place team. We managed to claw our way back, reducing the gap to just one lap, but ultimately finished behind them and were relegated to the losers' bracket.

In keeping with the theme of the day, our battery disconnected on the very first lap of the next race, bringing our competitive run to an unfortunate end. We continued racing in the spirit of the competition, but this was to be our last dance.

## **Meet the Team**

We are incredibly grateful to have had the opportunity to build, experiment with and race autonomous cars this semester. A huge thank you to Prof. Mangharam, the TAs, and our fellow competitors for making RoboRacer such an enjoyable and rewarding experience. Unfortunate turns notwithstanding, we had a wonderful time!

![Team picture.](/media/news/news-beyond-the-raceline-autonomous-racing-with-mpc-and-dynamic-o-2.webp)

*Team 8*

---
