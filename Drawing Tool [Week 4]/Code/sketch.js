/* 
  Comet Trail
 */

let flock;

function setup() {
  createCanvas(1000, 1000);

  // Gradient background 
  let topColor    = color(63, 94, 251);   // blue
  let bottomColor = color(188, 78, 156);  // purple
  for (let y = 0; y < height; y++) {
    let inter = map(y, 0, height, 0, 1);
    let c = lerpColor(topColor, bottomColor, inter);
    stroke(c);
    line(0, y, width, y);
  }

  flock = new Flock();
  for (let i = 0; i < 50; i++) {
    let b = new Boid(random(width), random(height));
    flock.addBoid(b);
  }
}

function draw() {
  // Redraw gradient each frame so boids draw on top of a clean background
  let topColor    = color(63, 94, 251);
  let bottomColor = color(188, 78, 156);
  for (let y = 0; y < height; y++) {
    let inter = map(y, 0, height, 0, 1);
    let c = lerpColor(topColor, bottomColor, inter);
    stroke(c);
    line(0, y, width, y);
  }

  flock.run();

  // Instructions
  fill(255, 255, 255);
  noStroke();
  textSize(15);
  textStyle(BOLDITALIC);
  stroke(28, 125, 235);
  text("Click anywhere for lines to follow mouse.", 20, 50);
  text("Press 's' for separation.", 30, 70);
  text("Press 'a' for alignment.", 40, 90);
  text("Press 'c' for cohesion.", 50, 110);
  text("Press any other key to clear effects.", 60, 130);
}

// Flock
function Flock() {
  this.boids = [];
}

Flock.prototype.run = function () {
  for (let i = 0; i < this.boids.length; i++) {
    this.boids[i].run(this.boids);
  }
};

Flock.prototype.addBoid = function (b) {
  this.boids.push(b);
};

// Boid
function Boid(x, y) {
  this.acceleration = createVector(0, 0);
  this.velocity     = createVector(random(-1, 2), random(-1, 2));
  this.position     = createVector(x, y);
  this.r            = 1.0;
  this.maxSpeed     = 8;
  this.maxForce     = 0.3;

  // main trail — current positions
  this.trail       = [];
  this.trailLength  = 50;

  // ghost trail — lags behind by ghostDelay frames
  this.ghostTrail  = [];
  this.ghostDelay  = 40;

  // light tones 
  this.col = color(
    random(255, 255, 0),
    random(255, 255, 0),
    255
  );
}

Boid.prototype.run = function (boids) {
  this.flock(boids);
  this.update();
  this.borders();
  this.render();
};

Boid.prototype.applyForce = function (force) {
  this.acceleration.add(force);
};

Boid.prototype.flock = function (boids) {
  let sep = this.separate(boids);
  let ali = this.align(boids);
  let coh = this.cohesion(boids);
  let fol = this.mouse(boids);

  sep.mult(0.8);
  ali.mult(0.4);
  coh.mult(0.9);
  fol.mult(0.4);

  if (key == "s")      this.applyForce(sep);
  else if (key == "a") this.applyForce(ali);
  else if (key == "c") this.applyForce(coh);

  this.applyForce(fol);
};

Boid.prototype.update = function () {
  this.velocity.add(this.acceleration);
  this.velocity.limit(this.maxSpeed);
  this.position.add(this.velocity);

  // push current position into main trail
  this.trail.push(this.position.copy());
  if (this.trail.length > this.trailLength) {
    this.trail.shift();
  }

  // ghost trail reads from main trail with a delay
  // once trail is long enough, take the position from ghostDelay frames ago
  if (this.trail.length > this.ghostDelay) {
    this.ghostTrail.push(this.trail[this.trail.length - 1 - this.ghostDelay].copy());
    if (this.ghostTrail.length > this.trailLength) {
      this.ghostTrail.shift();
    }
  }

  this.acceleration.mult(0);
};

Boid.prototype.render = function () {
  let n = this.trail.length;
  if (n < 2) return;

  let speed = this.velocity.mag();
  let r = red(this.col), g = green(this.col), b = blue(this.col);

  // Ghost trail
  let ng = this.ghostTrail.length;
  if (ng >= 2) {
    for (let i = 0; i < ng - 1; i++) {
      let t      = i / (ng - 1);
      let alpha  = lerp(0, 60, t * t);   // very faint
      let weight = lerp(0.1, 0.6, t);    // very thin
      stroke(r, g, b, alpha);
      strokeWeight(weight);
      line(
        this.ghostTrail[i].x,   this.ghostTrail[i].y,
        this.ghostTrail[i+1].x, this.ghostTrail[i+1].y
      );
    }
  }

  // Main comet tail 
  for (let i = 0; i < n - 1; i++) {
    let t      = i / (n - 1);
    let alpha  = lerp(0, 210, t * t);
    let weight = lerp(0.1, 1.2, t);     // thinner max: was 2.5, now 1.2
    stroke(r, g, b, alpha);
    strokeWeight(weight);
    line(
      this.trail[i].x,   this.trail[i].y,
      this.trail[i+1].x, this.trail[i+1].y
    );
  }

  // Comet head 
  let head = this.trail[n - 1];
  let glow = map(speed, 0, this.maxSpeed, 3, 3);

  noStroke();

  fill(r, g, b, 35);
  ellipse(head.x, head.y, glow * 3, glow * 3);

  fill(r, g, b, 90);
  ellipse(head.x, head.y, glow * 1.5, glow * 1.5);

  fill(220, 240, 255, 240);
  ellipse(head.x, head.y, glow * 0.5, glow * 0.5);
};

Boid.prototype.seek = function (target) {
  let desired = p5.Vector.sub(target, this.position);
  desired.normalize();
  desired.mult(this.maxSpeed);
  let steer = p5.Vector.sub(desired, this.velocity);
  steer.limit(this.maxForce);
  return steer;
};

Boid.prototype.borders = function () {
  if (this.position.x < -this.r)        this.position.x = width  + this.r;
  if (this.position.y < -this.r)        this.position.y = height + this.r;
  if (this.position.x > width  + this.r) this.position.x = -this.r;
  if (this.position.y > height + this.r) this.position.y = -this.r;
};

Boid.prototype.separate = function (boids) {
  let desiredSeparation = 100;
  let steer = createVector(0, 0);
  let count = 0;

  for (let i = 0; i < boids.length; i++) {
    let d = p5.Vector.dist(this.position, boids[i].position);
    if (d > 0 && d < desiredSeparation) {
      let diff = p5.Vector.sub(this.position, boids[i].position);
      diff.normalize();
      steer.add(diff);
      count++;
    }
  }

  if (count > 0) steer.div(count);

  if (steer.mag() > 0) {
    steer.normalize();
    steer.mult(this.maxSpeed);
    steer.sub(this.velocity);
    steer.limit(this.maxForce);
  }

  return steer;
};

Boid.prototype.align = function (boids) {
  let neighbordist = 100;
  let sum   = createVector(0, 0);
  let count = 0;

  for (let i = 0; i < boids.length; i++) {
    let d = p5.Vector.dist(this.position, boids[i].position);
    if (d > 0 && d < neighbordist) {
      sum.add(boids[i].velocity);
      count++;
    }
  }

  if (count > 0) {
    sum.div(count);
    sum.normalize();
    sum.mult(this.maxSpeed);
    let steer = p5.Vector.sub(sum, this.velocity);
    steer.limit(this.maxForce);
    return steer;
  }
  return createVector(0, 0);
};

Boid.prototype.cohesion = function (boids) {
  let neighbordist = 30;
  let sum   = createVector(0, 0);
  let count = 0;

  for (let i = 0; i < boids.length; i++) {
    let d = p5.Vector.dist(this.position, boids[i].position);
    if (d > 0 && d < neighbordist) {
      sum.add(boids[i].position);
      count++;
    }
  }

  if (count > 0) {
    sum.div(count);
    return this.seek(sum);
  }
  return createVector(0, 0);
};

Boid.prototype.mouse = function (boids) {
  if (mouseIsPressed) return this.seek(createVector(mouseX, mouseY));
  return createVector(0, 0);
};