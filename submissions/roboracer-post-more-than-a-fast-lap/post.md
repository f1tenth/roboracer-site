## More Than a Fast Lap

Our goal was to build a car that could drive quickly, handle obstacles, and stay consistent over multiple laps. Across Race 2 and Race 3, we learned that lap time depended on more than the controller alone. Steering response, braking, the racing line, and decisions around other cars all mattered.

## Race 2: Finding Speed with MPPI

In Race 2, we used Model Predictive Path Integral control (MPPI) to choose steering and speed commands. The controller compared possible trajectories and selected a path that followed the racing line while maintaining clearance from obstacles.

This approach gave us strong pace, but consistency remained a challenge. Intermittent stops interrupted runs, and a box hidden behind another obstacle became visible too late for the car to avoid it. A fast individual lap did not always translate into a strong race.

For Race 3, we focused on making the car’s behavior more predictable and repeatable.

![Race 2](youtube:qhOsf79bTq8)

*Race 2*

## Race 3: Tuning for the Real Car

Our final stack used Pure Pursuit to follow a raceline, with additional corrections for the car’s steering behavior.

One major issue was steering delay. At higher speeds, the car had already moved forward by the time a command affected its heading, which contributed to weaving. We measured this delay from recorded driving data and adjusted the controller to aim from the car’s predicted position when the command would take effect.

We also calibrated steering gain and bias, accounted for the different left and right steering limits, and adjusted the raceline around difficult corners and nearby barriers. These changes helped the controller work with the car’s actual capabilities.

Speed planning followed the shape of the track: accelerate on straights, brake before tight turns, and reduce speed when the car drifted away from its line. We settled on a **6 m/s speed cap**, prioritizing controlled cornering and clean exits over a higher peak speed.

![Final race](youtube:zqlLZOiyptI)

*Final race*

## Results and Takeaways

In Race 2, we finished **8th despite being the fastest team, with an average lap time of 9.3 seconds**. We had the pace, but we could not maintain it consistently throughout the race. In the final race, we finished **6th**.

Looking back, my biggest regret is that we did not continue with MPPI for the final race. Hardware issues with our car made it difficult to get the controller working as intended, and we ultimately switched to Pure Pursuit. Although that was our practical choice at the time, I would have liked the opportunity to resolve those issues and explore how much more we could achieve with MPPI.

## Team 3

![Contributed code, tested the car’s performance, and helped optimize the parameters.](/media/news/news-more-than-a-fast-lap-1.webp)

*Samuel Chua*

![Developed the racing software and worked on hardware integration and tuning.](/media/news/news-more-than-a-fast-lap-2.webp)

*Lintao Feng*

![Optimized the simulation](/media/news/news-more-than-a-fast-lap-3.webp)

*Robert Jahnke*

![Developed the racing software and worked on the car’s hardware](/media/news/news-more-than-a-fast-lap-4.webp)

*Gayatri Kumar*
