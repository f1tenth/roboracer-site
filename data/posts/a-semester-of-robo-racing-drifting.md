## RoboRacer: Fall 2026 through Team 9's lens

Another riveting racing season at Robo-racer for Fall 2026. With a strong performance throughout the semester in the races and an interesting final project with Controlled Drifting via Reinforcement Learning, we reflect back on a huge amount of learning and the joy in the process, understanding and implementing these concepts.

## Team 9 Final Race Day

After strong finishes in for the two races at the start and around mid-terms for the semester in Levine Hall in positions 7th and 4th respectively, Team 9 was poised to put in an adventurous effort for the final race.

![Ziming, Vatsal & Ruturaj at the Start Line](/media/news/news-a-semester-of-robo-racing-drifting-1.webp)

*Preparing for the first race: Pole Position*

The team started strong with the first race in the first place, although left wanting for grip over a certain laps on the straights, causing to slip on straights and lose localization. But did not finish so far back as to get eliminated from the heats and move down to the loser's bracket. Race 2 and Race 3 for the team were also similar as the team managed to push through the rounds and get qualified for further brackets. Unfortunately, during the course of the fourth race for the team, the soldering for the main power board switch got yanked off in a side brush of the car with the wall. With not enough time to mend things, as even though with the qualification meant racing right after the current race, we had to back out of the main bracket and subsequently had to step down from racing in the loser's bracket too. As much as we were gutted, we were confident of a Top 4 finish nevertheless.

![Race Start- Team 9](youtube:MfcTmxymdr0)

*The team decided to use the Pure Pursuit algorithm after testing MPPI and PP, a day each of the two practice days.tart Team 9*

### TEAM 9 FINISHING 9TH OVERALL; FOR THE LOVE OF THE NUMBER GAME!

## Final Project Overview: Controlled Drifting with RL

Most autonomous racing algorithms try to keep the tires gripping. For our ESE 6150 final project, we did the opposite. We trained a reinforcement-learning policy to make a RoboRacer car follow a path while sliding sideways at a chosen drift angle, about 30° in the corners and straight on the straights.

The hard part isn't the learning. A policy trained in simulation only works on the real car if the simulator slides the way the car does. In the stock RoboRacer simulator, the tires keep gaining grip until about 30° of slip, so the car basically never breaks loose.

![This image provides an over-arching view of the project pipeline we followed to implement RL Drifting](/media/news/news-a-semester-of-robo-racing-drifting-2.webp)

*System Overview*

![The picture is about the tire data logged to identify the friction limits for the tire](/media/news/news-a-semester-of-robo-racing-drifting-3.webp)

*Tire slip measurements*

We replaced the simulator's tire with a simplified Pacejka model, where grip drops off once the tire starts sliding and spinning the wheels reduces side grip. To get realistic numbers, we drifted the car around in circles with a joystick and logged the data. The car held about 0.77 g at the grip limit and about  0.52 g once it was sliding.

To speed things up, we rewrote the simulator in PyTorch so that 512 cars could train at the same time on one GPU. Each car got slightly different friction, tire and delay settings, so the policy wouldn't overfit to a single version of the car.

The policy itself is a small neural network. It takes in the car's velocities, yaw rate, distance from the path and the next few meters of track, and it outputs a steering angle and a wheel speed 50 times per second. The reward gives points for staying on the path, holding the target drift angle and turning at a rate that matches the path. We made overshooting into a spin cost more than losing the drift.

The car also has no sensor that measures sideways velocity directly. Our first estimate came from the particle filter and jumped every time localization did. We wrote a Kalman filter that combines the RealSense camera's IMU with LiDAR odometry, which reduced the sideways-velocity error by 10 to 20 times.

![This figure highlights how we improved our state estimator signals to get sensible signal outputs for velocity estimates](/media/news/news-a-semester-of-robo-racing-drifting-4.webp)

*State estimation improvement architecture*

### Going back and forth between sim and car

We spent most of the project in a loop: train in sim, test on the car, use the logs to correct the simulator, and train again.

Our first policy on the car was too cautious. It drove a full ellipse without stopping but only drifted about 7°, even though we had already held 20–30° drifts by hand. The next policy went the other way. In simulation it held a steady 26° drift in 63 of 64 randomized runs, but on the real car it reached 30–54° of slip and spun out within one to three seconds. When we looked into it, the simulator was using a rotational inertia about three times lower than the car's.

![Levine Hall Drift: Circle](youtube:5hjaDoyj2-U)

*Circle Drifting*

So we fit the simulator to those failed runs and retrained from scratch. The new policy used much less counter-steer (about 7° instead of 24°) and stayed in control for around 20 seconds.

### Our Learnings

Looking back, most of our problems came from the simulator rather than from the RL algorithm. The model only became reliable after we fit it to data from our own policy's runs, since the policy got the car into situations we never reached when driving by hand.

The policy also kept finding ways around the reward. At one point it cut inside the circle, and later it alternated between tracking the path and drifting. Each time we had to go back and change the reward. Localization was another issue: at almost 5 m/s the particle filter lost track of the car, so the controller now uses velocities from our Kalman filter instead.

![Levine Hall Drift: Ellipse](youtube:YpGtqPf0Sdw)

*An instance of reward hacking we observed*

### "We are grateful to our professor Dr. Rahul Mangharam & the entire teaching team (Ahmad, Cedric, Milan & Manasi) for their extraordinary efforts into make this course an enjoyable one. Also to everyone part of the xLAB, who had contributions into make this course better and up-to-date in terms of the modules."

\-Team 9
