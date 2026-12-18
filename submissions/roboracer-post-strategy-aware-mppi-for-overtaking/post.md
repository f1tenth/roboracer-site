Hi, we are team 12 (Shafaa Munjal, Jacob Bauman, Simon Higgins, Kevin Huang)! For our final project, our team tried to answer one main question: can we build racing strategies into an MPPI controller? Standard MPPI only tries small random changes to its last plan and blends them together. We wanted to bias it toward specific moves, like passing left, right, or breaking, and have it commit to the best one.

### Problem:

MPPI (Model Predictive Path Integral control) works like this: every update, it takes its last plan, makes thousands of slightly randomized copies, scores each one, and blends them into a new plan. Better copies are weighted more. This works really well when the right move is close to what the car was already doing, like following the racing line or a predictable opponent. It struggles in two key situations: (1) If an opponent suddenly brakes or swerves, the right move may be far from the old plan, and small random changes might not find it in time (2) If passing on the left and passing on the right both look equally good, they get about the same weight so when MPPI averages them, left and right cancel out to a straight path, crashing right into the other car in front of us. Instead of hoping the right move shows up in our random samples, we wanted the controller to always have clear strategies to choose from.

![Left + right = straight: MPPI's averaged plan (red) drives into the opponent.](/media/news/news-strategy-aware-mppi-for-overtaking-1.webp)

*Standard MPPI blends all its sampled paths. With good options on both sides of the opponent, the averaged plan (red) goes straight into it.*

### Our Approach:

Our key idea is to bias MPPI's samples toward racing strategies, then commit to the one we pick. The strategies are always considered, but they're scored with the same cost as everything else, so they will still have to earn the win. It works in two stages:

1. Stage 1: Strategy Search
   - The car comes up with 24 rough plans:
     - keep doing what it's doing
     - pass on the left
     - pass on the right
     - brake
     - 20 smooth random plans
   - The pass-left and pass-right plans are quick lane changes that shift the car about 0.4 sideways
   - A safely filter throws out any plan that gets too close to a wall or to where the opponent is predicted to be
   - The 3 plans with the lowest cost move on to Stage 2

<!-- -->

1. Stage 2: Refine, then choose
   - Each of the 3 plans gets 1,000 small variations, which are scored and blended only within their group (a "left" plan is never averaged with a "right" plan)
   - The car then compares the 3 refined plans and picks the best one
   - If the top two are within 10 points of each other, it sticks with the one closest to what is was already doing, adding a switching hurdle to stop the car from twitching between left or right
   - The car drives the first fraction of a second of that plan, then repeats the whole process

![A list of 24 candidate plans: keep current plan, 20 smooth random plans, pass left, pass right, and brake. Next to it, a safety filter with the formula that scores each plan's distance to walls and the opponent; plans scoring below 0.5 are discarded. The three lowest-cost plans move on to the next stage.](/media/news/news-strategy-aware-mppi-for-overtaking-2.webp)

*Stage 1: the car builds 24 rough plans (including pass left, pass right and brake), throws out unsafe ones, and keeps the 3 best.*

![Three colored groups, each refined with 1,000 rollouts and averaged only within its own group. Beside them, a flowchart: re-score the three group plans and check whether the cost gap is less than 10. If yes, keep the plan closest to the previous one. If no, switch to the cheaper plan. Then execute the first step and repeat.](/media/news/news-strategy-aware-mppi-for-overtaking-3.webp)

*Stage 2: each of the 3 plans is refined separately with 1,000 variations, then the car commits to one, switching only if another is at least 10 points better.*

### The Cost Function:

Every plan gets penalty points, and the lowest score wins. We use several variables in the cost function.

1. Racing line: drifting off it costs points, but near the opponent this penalty drops 5x, so swinging out to pass is cheap
2. Heading and speed: pointing the wrong way or going the wrong speed costs points so when we catch a slower car, the target speed drops to the car in front of us' speed + 1 m/s so following is not punished
3. Walls: a big penalty for getting too close
4. Opponent: a big penalty for getting to close, checked at three points of the car: the rear axle, the middle, and near the front
5. Smoothness: a small penalty for jerky steering

Our plain-MPPI baseline uses exactly the same cost, so the comparison only tests the new planning method.

### Results:

We raced four planners in simulation which were plain MPPI, tuned plain MPPI, our strategic MPPI, and a "diverse" version that always compares the current plan, the best left option, and the best right option.

Each race lasted two minutes, and we threw in a mix of opponents that weave, break suddenly, cut front of us, or just drive slowly. The biggest difference showed up in safety. In our main test of 15 races, our strategic MPPI never stalled and only had 10 collisions. Plain MPPI stalled 3 times and got into 465 collisions, though most of those came from one race where it sadly got stuck against a wall and kept bumping into it.

Looking at all 60 single-opponent races, plain MPPI had 8 races go badly (it either stalled or hit things 20+ times). Our strategic MPPI has just 3, and the diverse version only 2. We also bumped into the opponent about a third as often as plain MPPI did (9 times vs. 28).

We think that this comes down to how our controller handles choices. It keeps "go left" and "go right as separate options and commits to one, instead of averaging them into a path straight into the other car. That said, it wasn't a clean win. When we gave plain MPPI a bit more randomness in its acceleration, it kept up with us on distance and was quite safe too, so overall the methods ended up close with our current strategy set.

![A table comparing plain MPPI, a tuned version, and our two strategic versions across different race types, showing distance driven, collisions, and stalls. Plain MPPI crashed a lot more in the main test, while ours had no stalls.](/media/news/news-strategy-aware-mppi-for-overtaking-4.webp)

*Results in simulation: (meters, collisions, stalls).*

### Next Steps:

We are excited to experiment with a couple different ideas. First, we want to try planning strategies backwards. What this means is that we will start from where we want the car to end up, and work backwards to figure out how to get there. Thus, we won't have to rely on fixed strategies like the current approach of static "steer left" or "steer right." Second, we want to come up with smarter, more advanced strategies that understand the track such as diving to the inside before a corner.
