Hi everyone! We're Team 1 from the Fall 2026 ESE 6150 (RoboRacer) course. For our final race, we used an MPPI algorithm, and for our final project, we worked on autonomously parallel parking a trailer. In this blog, we'll walk through what we built and the challenges we ran into.

![Team](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-1.webp)

## Race Introduction - MPPI

For those unfamiliar with MPPI (Model Predictive Path Integral), it's a control algorithm that works by sampling hundreds of possible driving decisions and then choosing a combination of the best performing plans. We started off with our implementation from Lab 8, which worked well in simulation, but on the real car the steering would constantly oscillate, and the car would occasionally brake unnecessarily when detecting obstacles. We made four main changes to improve this.

![MPPI on the race track](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-2.webp)

1. Our first change was to make the steering smoother. The original implementation treated each time step independently, which made the steering commands sensitive to random noise in the samples. We changed this to use correlated noise, so steering and throttle commands would change more gradually over time.

![correlated noise equation](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-3.webp)

2. The simulator didn't fully capture how our actual car behaved on the track, so we made the model more realistic by collecting data while driving. For example, the simulated car had better tire grip, and the steering servo had noticeable delays and couldn't turn equally far in both directions. We used the collected data to update the model so MPPI could make decisions based on the real car.
3. We also ran into problems with obstacle detection. We used LiDAR scans and the track map to identify obstacles, but small localization errors sometimes made the track walls look like obstacles. This caused the car to brake or suddenly steer away even when there was nothing in front of it. To fix this, we aligned each LiDAR scan with the map and filtered out points near known walls.
4. Another issue was the delay between estimating the car's position and applying a new steering command. By the time MPPI finished calculating its plan, the car had already moved. We addressed this by predicting where the car would be when the new command took effect and using that position as the starting point for planning.

### **Results**

We finished 10th in the race with a mean lap time of 22.1 seconds. We took a fairly conservative approach during the race because we wanted to avoid crashing into other cars. Looking back, we could have pushed the speed more. The teams finishing at the top were willing to take more risks.

![MPPI on physical car on the track](youtube:Gpv1aAZYwas)

---

## **Project Introduction - Tow-tal Control**

For our final project, we wanted to autonomously parallel park with a trailer. This is harder than regular parallel parking because we can only steer the car, not the trailer directly. When reversing, even a small angle between the car and trailer (the hitch angle) can quickly grow.

![car with](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-4.webp)

### How we approached it

We built a controller that uses the trailer's rear axle to follow a planned path and continuously adjusts the car's steering to keep the trailer aligned.

We used A\* to find a path from the trailer's current position to the parking spot. To follow this path while reversing, we used a cascade controller. The outer loop looks at the trailer's position and calculates the desired hitch angle, while the inner loop adjusts the car's steering to maintain that angle. Since reversing naturally makes the trailer unstable, the controller continuously corrects the hitch angle to prevent small errors from growing.

The controller follows this relationship:

![controller relationship](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-5.webp)

The goal is to continuously correct the difference between hitch angle and target hitch angle as the car moves backward.

Once the trailer reaches the parking spot, we use Model Predictive Alignment to straighten and center it. This makes small back and forth movements to get the trailer into its final position.

![parallel park in simulation](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-6.webp)

*In simulation: the car (blue) reverses the trailer (orange) into a tight spot, then straightens up inside it.*

![trailer turns smoothly when reversing graph](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-7.webp)

*The car weaves while the trailer turns smoothly when reversing at 0.3 m/s.*

![Parallel Parking in Simulation](youtube:ECJPguzYYjI)

### The hitch angle sensor problem

The biggest problem we faced was finding a reliable way to measure the hitch angle. Our controller depends heavily on this measurement, so even small errors can cause the trailer to move in the wrong direction.

Our first attempt used a magnetic encoder (AS5600) mounted on the hitch. It worked well when the car was stationary, but when the car was driving, the readings became extremely noisy. We measured around 4.9° of RMS noise while driving, with occasional jumps of over 30°. As you can imagine, this wasn't usable for controlling the trailer.

We tried several software fixes, including filtering the readings and using an Extended Kalman Filter (EKF) to combine the sensor data with our trailer model. Unfortunately, none of these worked reliably.

![magnetic encoder mount](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-8.webp)

*magnetic encoder mount*

Eventually, we decided to switch to IMUs. We placed one on the trailer and used the existing IMU on the car. Neither sensor measures the hitch angle directly, but they both measure how quickly their respective bodies are rotating. By comparing their rotation rates, we could estimate how the angle between the car and trailer was changing.

![rate of change hitch angle equation](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-9.webp)

We integrated this difference over time and combined it with our kinematic model in an EKF to correct for sensor drift. This brought the noise down from 4.9° to around 0.2° RMS, which was a huge improvement and made reversing with the trailer much more reliable.

![error based on sensor](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-10.webp)

### Building the map while parking

Another goal we had was to make the car park without needing a map of the environment beforehand. In a real parking scenario, you won't necessarily know the exact layout of the area or where the available parking spots are.

To do this, we integrated SLAM Toolbox to build a map of the environment as the car drove around. We also had to modify our LiDAR processing to mask out the trailer so it didn't show up as obstacle in the map.

We managed to get the car to autonomously find and parallel park in a spot without a pre existing map when driving without the trailer. We also got the system to successfully build a map and find a parking spot with the trailer attached. However as the car drove around looking for a parking spot, errors in our hitch angle estimate accumulated over time. By the time the car found a spot and started reversing, the estimated trailer position was no longer accurate enough for the controller to park reliably. We weren't able to get the full map free parking system working with the trailer attached.

![car with trailer build map](/media/news/news-racing-with-mppi-autonomous-parallel-parking-with-a-trailer-11.webp)

*The map being built as the car drives, with the parking spot it found (green).*

### Video of Parallel Parking in physical car

![Parallel Parking Demo](youtube:Mw8i5Sxb6hA)

### Future goals

Looking ahead, our main goal would be to finish map free parking with the trailer attached, which mostly comes down to keeping the hitch angle estimate accurate over longer drives. We'd also like to make the planner faster, and if we're feeling brave, try it with two trailers.
