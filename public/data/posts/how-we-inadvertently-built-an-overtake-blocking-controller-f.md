## Background

On December 6th, 2026 we participated in the final race of the ESE6510 RoboRacer Autonomous Racing Cars course at the University of Pennsylvania. In preparation for this final race we developed two different race controllers and used both in the final race:

1. A hybrid pure pursuit, reinforcement learning and side planner controller
2. A pure reinforcement learning controller trained in simulation on the pre-mapped race-day track and adapted to the real car using output mapping curves

## Details of our two approaches

### Hybrid pure pursuit, RL and side-planning controller

The hybrid pure pursuit and reinforcement racing controller combined a pre-planned raceline, a pure pursuit steering controller, a residual reinforcement-learning policy to adjust the lateral offset and speed for overtaking of high-speed obstacles (other race cars) and a side planner for avoiding static obstacles and slow cars.

This approach was highly complex, requiring the integration of multiple different components together, but in theory best suited for handling the highly variable track at the race: from sharp chicanes to the long straight as well as opponents of all speeds and racing strategies.

## Pure reinforcement learning controller

The second approach we used was to train a controller to drive the race car using reinforcement learning in simulator. This included obstacle avoiding and avoiding or overtaking other cars. This reinforcement learning controller was trained as one of the parts of our final project for this course and relied directly on the Lidar scan and track map as an input and outputted steering and speed commands. It did not require any source of external localization (unlike the hybrid approach) and could simply run as soon as placed on the track (e.g. no setting an initial position). Since we wanted to preserve our ability to retrain the model in sim for future races, instead of training the model on the real car after the initial sim training, we used output mapping curves to account for different physics and car dynamics between the simulator and real car.

However, this controller design is also effectively a 'black box'. When encountering an unexpected scenario or a adjustment to its behavior is needed, it is not possible to simply tune some parameters (other than the very limited tuning offered in the output mapping curves) to change the controller's behavior, but it must be retrained in simulation.

## Results

### Overall results

Here is a summary table of the results from this race, including the race number, the controller used and the podium finish for that race.

![Table showing our overall results in each race and controller used](/media/news/news-how-we-inadvertently-built-an-overtake-blocking-controller-f-1.jpg)

### Pure RL controller

![Excerpt of pure RL controller driving in the first race](youtube:pQDPI6AlFME)

The above video shows how the pure RL controller has more controlled steering in straights (albeit still with some swerving), however slows down a lot in corners when it is unsure of where to proceed next. The output mapping curves worked okay to help the model trained in-simulation only to drive the car, though we were frequently balancing speed versus smooth steering.

The pure RL controller was far more robust to inaccurate Lidar scans than the hybrid approach below.

## Hybrid approach

![Excerpt of hybrid controller performance in the second race](youtube:EzAnoEncuYI)

As demonstrated in the above video, the hybrid approach can achieve faster speeds in straights, but relies on the particle filter for location positions. In practice sessions, it was robust and did not exhibit the above swerving behavior. Therefore, it is our hypothesis that with many Lidar sensors running simultaneously (the four cars on the track, plus many teams did not shut down their Lidar between races further increasing the number), the uncertainty in the laser scan messages increased, increasing inaccuracies in the particle filter and thus causing the above swerving.

However, this behavior gave us un unexpected competitive advantage by blocking overtake maneuvers from other faster cars. This advantage was further increased because the rules specified that in case of a collision the race was reset at the collision location and the aft colliding car must receive a distance penalty. The rules did not consider whether the front car was driving erratically, blocking, or in a straight line. Perhaps this is something that in the future RoboRacer competitions will change in the rules.

## Future improvements

As part of our final project, we also implemented a hierarchical reinforcement learning controller that used particle filtering to identify an opponent's race strategy (e.g. pure pursuit vs MPPI) and thus plan an overtake based on that information. This was not used in the race, but would be interesting to see how it would perform in a future race.

An additional area of improvement would be to create a more generalized reinforcement learning model for the RoboRacer car. This would require training it (in simulation and real-life) on not just different maps, but also different friction parameters, vehicle dynamics, opponent race strategies, unusual situations (e.g., sudden friction changes). As a result, it would be more robust to handling unexpected scenarios, able to drive vehicles with different dynamics (thus potentially eliminating the output mapping curves) and race a track without necessarily having that track in its original training data. This would, however, result in a significantly larger model, potentially requiring a more powerful computer on board the race car even just to run the model.
