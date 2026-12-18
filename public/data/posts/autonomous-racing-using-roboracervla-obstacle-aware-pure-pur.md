**Project Overview**

Autonomous racing requires a vehicle to turn its observations into decisions that can be executed in real time. This is especially demanding as the vehicle must maintain stable control, complete laps quickly, and, in head-to-head settings, respond to the behavior of other vehicles. To tackle this problem, we use the 1/10-scale RoboRacer platform to study whether a vision–language–action (VLA) model can serve as an onboard real-time trajectory planner 

Our RoboRacerVLA was trained using real-world driving demonstrations and Gaussian-splat reconstructions of Levine Hall and Bodek Lounge. In closed-loop simulation, it was able to complete 8/8 trials in each environment, achieving average speeds of 2.70 m/s in Levine and 2.52 m/s in Bodek. On the physical RoboRacer platform, the trained policy ran entirely onboard the NVIDIA Jetson Orin Nano and successfully completed laps around Levine Hall. From these results, this certainly showed the possibility of deploying compact VLAs for autonomous driving, and we are excited to bring this work further into multi-agent racing. 

**Final Race** 

We (Team 3) finished 6th overall, and honestly it still stings a little because of how close we got. We made it all the way to the winners' final, and on lap 8 our particle filter just stopped (till this day have no idea why). Our car lost track of where it was, and we got overtaken. We regrouped in the losers' final and finished 3rd. If anything, that one lap taught us more about building something reliable than any lab did. A fast car doesn't mean much if one piece of the stack can quietly die in the middle of a race.

![The before state of the car](/media/news/news-autonomous-racing-using-roboracervla-obstacle-aware-pure-pur-1.webp)

*The before state of the car*

A big part of our semester was hardware. At some point almost every part of our car had to be swapped out. We replaced the wheels, the tires, the chassis and the power board, so we basically rebuilt the whole thing from scratch, which is kind of funny looking back. It was frustrating while it was happening, but by race day we knew that car inside and out. For the race itself we went with good old pure pursuit. Out of everything we built over the semester, it was what we trusted most on our car.

![The aftermath of the car](/media/news/news-autonomous-racing-using-roboracervla-obstacle-aware-pure-pur-2.webp)

*The aftermath of the car*

What made the class special was the people. Everyone's car did really well on race day, and the level across all the teams was impressive. Even more than that, people were always willing to help each other out, even though we were all competing against each other. The competition might honestly be the main reason why we tried as hard as we did. It gave the class a real sense of fight. Knowing we'd be racing head to head made us want to push our car to its limits, and having a leaderboard for every lab made us want to do better on each racing algorithm along the way. This was one of the most fun classes I've taken or will ever take at Penn. Thank you so much!

![Team 3 Final Race](youtube:1rBOxCpbVoo)

*Team 3 Final Race*
