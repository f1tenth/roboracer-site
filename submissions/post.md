![The car](/media/news/news-final-race-reflections-consistency-over-raw-speed-1.webp)

*Our race car with its signature MDF wing*

For the final race, our approach was built on a Frenet-frame planner combined with model predictive control (MPC). On top of that we added obstacle avoidance with path selection, and opponent detection: we cluster the LiDAR scan and fit a bounding box around the other car. With these pieces the car could plan around both static obstacles and the opponent, which is what made overtaking possible.

The stack worked well in simulation, but we knew simulation would not be the final word, so we spent most of our remaining time on the real car. Over roughly 80+ laps on the track we tuned the parameters and refined the waypoints. Running that many laps also showed us the car's edge cases: spots where it occasionally behaved unpredictably. Once we could reproduce those, we compensated for them through parameter and waypoint adjustments. The result was a car that drove reasonably fast while staying stable and almost never touching the walls.

Our car was not the fastest in absolute terms, and several teams had quicker lap times. What helped us was consistency. Because we rarely crashed, we were in a position to overtake whenever a car ahead made a small mistake, and those few seconds turned out to matter. Finishing second honestly surprised us. If anything, it reminded us that in racing, staying on track can matter as much as going fast.

What we learned

1\. Real-world testing cannot be skipped. However good the algorithm looks in simulation, the real car finds problems that simulation never shows. When we first moved to hardware, the car was slow and kept crashing, and at one point we were quite discouraged. We used the limited time we had left to test as much as possible, gather feedback and adjust the parameters. Step by step the car became stable, then faster, and only then could we start working through its edge cases.

2\. Small details matter. It took several episodes of wheel slip and unstable behavior before we realized that tire cleanliness had a noticeable effect on grip. After that, we cleaned the tires before every session, which likely gave us a small but real improvement. The real world is messy, and it pays to look broadly for every factor that might affect performance, much like deliberately adding disturbances when training a robust policy.

3\. Middleware and drivers matter as much as the algorithm. During testing we saw noticeable sensor latency, occasional LiDAR dropouts and corrupted scans, and occasional localization failures from the particle filter. Each of these widens the sim-to-real gap. A more reliable low-level software stack would let the high-level algorithms perform closer to their potential.

Future work

More capable control and planning. We feel we have pushed Frenet planning plus MPC close to its limits on this platform. The first-place team's drifting car was in a different league from the rest of the field, which shows how much room remains. Approaches that model tire dynamics and operate nearer the friction limit, or learning-based controllers, would be natural next steps.

Improving middleware and drivers. Reducing sensor latency and handling LiDAR and localization failures gracefully would directly improve reliability and shrink the sim-to-real gap.

Closing the sim-to-real gap systematically. Instead of compensating for edge cases by hand, we could identify a better vehicle model from logged data, or randomize simulation parameters, so that tuning transfers better to the real car.

Smarter racing strategy. Predicting the opponent's trajectory rather than just treating it as a box, and deciding when an overtake is worth the risk.

Overall

This was a very rewarding and intensive learning experience. Taking algorithms off the screen and onto a real car taught us lessons we could not have learned any other way, and we are grateful to the teaching staff and to the other teams for a great race.
