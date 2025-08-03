import Phaser from 'phaser';

export interface TrickData {
  name: string;
  points: number;
  multiplier: number;
}

export class Player extends Phaser.Physics.Matter.Sprite {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  
  // Movement properties (scaled for Matter.js)
  private maxSpeed = 25;
  private acceleration = 0.5;
  private deceleration = 800;
  private jumpPower = 25;
  private wallJumpPower = 22;
  
  // Momentum system
  private momentum = 0;
  private maxMomentum = 150;
  private momentumDecay = 0.95;
  
  // Parkour state
  private canWallJump = false;
  private wallJumpTimer = 0;
  private lastWallSide: 'left' | 'right' | null = null;
  private isSliding = false;
  private canDash = true;
  private dashCooldown = 0;
  
  // Wall running (scaled for Matter.js)
  private isWallRunning = false;
  private wallRunTimer = 0;
  private maxWallRunTime = 2000; // 2 seconds max wall run
  private wallRunSpeed = 8;
  private minSpeedForWallRun = 3;
  
  // Trick system
  private trickCombo = 0;
  private lastTrickTime = 0;
  private comboWindow = 1000; // ms
  private airTime = 0;
  private totalScore = 0;
  
  // Power-ups
  private powerups: Set<string> = new Set();
  
  // Ground following system
  private terrainPoints: number[][] = [];
  private groundFollowingEnabled = true;
  
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene.matter.world, x, y, 'player');
    
    scene.add.existing(this);
    
    // Configure Matter.js body
    this.setRectangle(32, 48);
    this.setFrictionAir(0.05); // Increased air friction to prevent wild acceleration
    this.setFriction(0.5); // Increased ground friction
    this.setBounce(0.05); // Reduced bounce to stick better to ground
    this.setFixedRotation(); // Prevent player from rotating
    
    this.createControls();
    this.createAnimations();
    this.initializeTerrainData();
  }
  
  private initializeTerrainData(): void {
    // Store the terrain points for ground following
    const groundY = 750;
    this.terrainPoints = [
      [0, groundY], [300, groundY],           // Flat start
      [500, groundY - 50], [700, groundY - 100], [900, groundY - 100], // Hill 1 up
      [1100, groundY - 80], [1300, groundY - 40], [1500, groundY],     // Hill 1 down
      [1750, groundY],                        // Flat section
      [1900, groundY - 30], [2100, groundY - 80], [2300, groundY - 140], [2500, groundY - 180], // Hill 2 up
      [3100, groundY - 180],                  // Flat peak
      [3300, groundY - 140], [3500, groundY - 80], [3700, groundY],    // Valley down
      [3900, groundY - 60], [4100, groundY - 120], [4300, groundY - 160], // Final hill up
      [5000, groundY - 160]                   // End
    ];
  }
  
  private createControls(): void {
    this.cursors = this.scene.input.keyboard!.createCursorKeys();
    this.wasd = this.scene.input.keyboard!.addKeys('W,S,A,D') as any;
    
    // Trick controls
    this.scene.input.keyboard!.on('keydown-SPACE', this.performJump, this);
    this.scene.input.keyboard!.on('keydown-SHIFT', this.performDash, this);
    this.scene.input.keyboard!.on('keydown-Q', () => this.performTrick('spin'), this);
    this.scene.input.keyboard!.on('keydown-E', () => this.performTrick('flip'), this);
    this.scene.input.keyboard!.on('keydown-R', () => this.performTrick('roll'), this);
  }
  
  private createAnimations(): void {
    // Create simple colored rectangle as placeholder
    this.setTint(0x00ff00);
  }
  
  private isOnGround(): boolean {
    // Universal ground detection - works on any platform
    const body = this.body as MatterJS.BodyType;
    // Player is on ground if they're not moving vertically much (touching any surface)
    return Math.abs(body.velocity.y) < 1;
  }
  
  update(delta: number): void {
    this.handleMovement(delta);
    this.updateMomentum(delta);
    this.updateTrickSystem(delta);
    this.updateCooldowns(delta);
    this.checkAirTime(delta);
    this.updateWallRunning(delta);
    
    // Apply ground following if enabled and close to terrain
    this.applyGroundFollowing();
    
    // Debug output (uncomment if needed)
    // const body = this.body as MatterJS.BodyType;
    // if (Math.random() < 0.02) {
    //   console.log(`Player pos: (${this.x.toFixed(1)}, ${this.y.toFixed(1)}), vel: (${body.velocity.x.toFixed(2)}, ${body.velocity.y.toFixed(2)}), onGround: ${this.isOnGround()}`);
    // }
  }
  
  private handleMovement(delta: number): void {
    const body = this.body as MatterJS.BodyType;
    const onGround = this.isOnGround();
    const leftPressed = this.cursors.left.isDown || this.wasd.A.isDown;
    const rightPressed = this.cursors.right.isDown || this.wasd.D.isDown;
    
    // Apply gentle downward force when moving fast to stick to slopes
    if (Math.abs(body.velocity.x) > 15 && body.velocity.y < 5) {
      this.applyForce({ x: 0, y: 0.002 }); // Small downward force for ground sticking
    }
    
    // Horizontal movement
    if (leftPressed) {
      this.accelerateLeft(delta);
    } else if (rightPressed) {
      this.accelerateRight(delta);
    } else if (onGround) {
      this.decelerate(delta);
    }
    
    // Wall sliding
    this.handleWallSliding();
    
    // Conservative momentum bonus (only when on ground)
    let currentMaxSpeed = this.maxSpeed;
    if (onGround) {
      const momentumBonus = (this.momentum / this.maxMomentum) * 10; // Reduced from 100 to 10
      currentMaxSpeed = this.maxSpeed + momentumBonus;
    }
    
    if (Math.abs(body.velocity.x) > currentMaxSpeed) {
      this.setVelocityX(Math.sign(body.velocity.x) * currentMaxSpeed);
    }
  }
  
  private applySlopePhysics(delta: number): void {
    const body = this.body as MatterJS.BodyType;
    const onGround = this.isOnGround();
    if (!onGround) return;
    
    // Simple slope physics - add horizontal force based on slope
    const velocityChangeY = body.velocity.y;
    const slopeForce = velocityChangeY * 0.00005; // Reduced from 0.0001 - less sliding
    
    // Only apply if player isn't actively controlling
    const leftPressed = this.cursors.left.isDown || this.wasd.A.isDown;
    const rightPressed = this.cursors.right.isDown || this.wasd.D.isDown;
    
    if (!leftPressed && !rightPressed) {
      // Apply slope force when not actively moving
      this.applyForce({ x: slopeForce, y: 0 });
    } else {
      // Assist movement on slopes when actively moving (reduced assistance)
      const assistMultiplier = velocityChangeY > 2 ? 1.05 : 0.95; // Reduced from 1.1/0.9
      if ((rightPressed && velocityChangeY > 2) || (leftPressed && velocityChangeY < -2)) {
        this.setVelocityX(body.velocity.x * assistMultiplier);
      }
    }
  }
  
  private accelerateLeft(delta: number): void {
    const force = this.acceleration * (delta / 1000);
    this.applyForce({ x: -force, y: 0 });
  }
  
  private accelerateRight(delta: number): void {
    const force = this.acceleration * (delta / 1000);
    this.applyForce({ x: force, y: 0 });
  }
  
  private decelerate(delta: number): void {
    const body = this.body as MatterJS.BodyType;
    const damping = 0.8;
    this.setVelocityX(body.velocity.x * damping);
  }
  
  private updateMomentum(delta: number): void {
    const body = this.body as MatterJS.BodyType;
    const speed = Math.abs(body.velocity.x);
    const onGround = this.isOnGround();
    
    // Calculate slope influence on momentum
    let slopeMultiplier = 1;
    if (onGround) {
      const slopeInfluence = this.calculateSlopeInfluence();
      slopeMultiplier = slopeInfluence;
    }
    
    if (speed > this.maxSpeed * 0.8) {
      this.momentum = Math.min(this.momentum + (delta / 20) * slopeMultiplier, this.maxMomentum);
    } else {
      this.momentum *= this.momentumDecay;
    }
  }
  
  private calculateSlopeInfluence(): number {
    const body = this.body as MatterJS.BodyType;
    const onGround = this.isOnGround();
    if (!onGround) return 1;
    
    // Approximate slope based on velocity change
    // Downhill = gain momentum faster, uphill = lose momentum faster
    const velocityChange = body.velocity.y;
    
    if (velocityChange > 3) {
      // Going downhill - moderate boost (was 2.0)
      return 1.3;
    } else if (velocityChange < -3) {
      // Going uphill - reduce momentum gain (was 0.3)
      return 0.6;
    }
    
    return 1; // Flat ground
  }
  
  private handleWallSliding(): void {
    const body = this.body as MatterJS.BodyType;
    const onGround = this.isOnGround();
    const currentSpeed = Math.abs(body.velocity.x);
    const upPressed = this.cursors.up.isDown || this.wasd.W.isDown;
    
    // Simplified wall detection - will need proper collision detection later
    const touchingWall = false; // Placeholder - Matter.js collision detection needed
    
    if (!onGround && touchingWall) {
      this.canWallJump = true;
      // this.lastWallSide = ... // Need proper wall side detection
      
      // Check for wall running conditions
      if (upPressed && currentSpeed >= this.minSpeedForWallRun && this.wallRunTimer < this.maxWallRunTime) {
        this.startWallRunning();
      } else if (body.velocity.y > 0.5 && !this.isWallRunning) {
        this.setVelocityY(0.5); // Wall slide speed
        this.isSliding = true;
      }
    } else if (onGround) {
      this.canWallJump = false;
      this.isSliding = false;
      this.canDash = true; // Reset dash on ground
      this.stopWallRunning();
    } else {
      this.stopWallRunning();
    }
  }
  
  private performJump(): void {
    const onGround = this.isOnGround();
    
    if (onGround) {
      this.setVelocityY(-this.jumpPower);
      this.addMomentum(10);
    } else if (this.canWallJump) {
      this.performWallJump();
    }
  }
  
  private performWallJump(): void {
    const jumpDirection = this.lastWallSide === 'left' ? 1 : -1;
    this.setVelocityY(-this.wallJumpPower);
    this.setVelocityX(jumpDirection * (this.maxSpeed * 0.8));
    
    this.canWallJump = false;
    this.addMomentum(15);
    this.performTrick('wallJump');
  }
  
  private performDash(): void {
    if (!this.canDash || this.dashCooldown > 0) return;
    
    const body = this.body as MatterJS.BodyType;
    const direction = Math.sign(body.velocity.x) || 1;
    this.setVelocityX(direction * (this.maxSpeed * 1.5));
    
    this.canDash = false;
    this.dashCooldown = 500; // ms
    this.addMomentum(20);
    this.performTrick('dash');
  }
  
  private performTrick(trickName: string): void {
    const onGround = this.isOnGround();
    if (onGround && trickName !== 'dash' && trickName !== 'wallJump' && trickName !== 'wallRun') return;
    
    const currentTime = this.scene.time.now;
    const tricks: Record<string, TrickData> = {
      spin: { name: 'Spin', points: 100, multiplier: 1.2 },
      flip: { name: 'Flip', points: 150, multiplier: 1.5 },
      roll: { name: 'Roll', points: 75, multiplier: 1.1 },
      dash: { name: 'Dash', points: 200, multiplier: 1.3 },
      wallJump: { name: 'Wall Jump', points: 250, multiplier: 1.8 },
      wallRun: { name: 'Wall Run', points: 300, multiplier: 2.0 }
    };
    
    const trick = tricks[trickName];
    if (!trick) return;
    
    // Combo system
    if (currentTime - this.lastTrickTime < this.comboWindow) {
      this.trickCombo++;
    } else {
      this.trickCombo = 1;
    }
    
    const comboMultiplier = 1 + (this.trickCombo - 1) * 0.5;
    const momentumMultiplier = 1 + (this.momentum / this.maxMomentum);
    const airTimeMultiplier = Math.min(1 + (this.airTime / 2000), 3);
    
    const points = Math.floor(
      trick.points * 
      trick.multiplier * 
      comboMultiplier * 
      momentumMultiplier * 
      airTimeMultiplier
    );
    
    this.totalScore += points;
    this.lastTrickTime = currentTime;
    
    // Visual feedback
    this.scene.add.text(this.x, this.y - 50, `${trick.name}\n+${points}`, {
      fontSize: '16px',
      color: '#ffff00'
    }).setOrigin(0.5).setDepth(100);
    
    console.log(`${trick.name} - ${points} points! Combo: x${this.trickCombo} Total: ${this.totalScore}`);
  }
  
  private addMomentum(amount: number): void {
    this.momentum = Math.min(this.momentum + amount, this.maxMomentum);
  }
  
  private updateTrickSystem(delta: number): void {
    const currentTime = this.scene.time.now;
    if (currentTime - this.lastTrickTime > this.comboWindow) {
      this.trickCombo = 0;
    }
  }
  
  private updateCooldowns(delta: number): void {
    if (this.dashCooldown > 0) {
      this.dashCooldown -= delta;
    }
  }
  
  private checkAirTime(delta: number): void {
    const onGround = this.isOnGround();
    if (!onGround && !this.isWallRunning) {
      this.airTime += delta;
    } else {
      this.airTime = 0;
    }
  }
  
  private startWallRunning(): void {
    if (this.isWallRunning) return;
    
    this.isWallRunning = true;
    this.wallRunTimer = 0;
    this.setVelocityY(-this.wallRunSpeed);
    this.isSliding = false;
    
    // Visual feedback - change color to blue when wall running
    this.setTint(0x0088ff);
    
    // Add momentum for wall running
    this.addMomentum(25);
    this.performTrick('wallRun');
  }
  
  private stopWallRunning(): void {
    if (!this.isWallRunning) return;
    
    this.isWallRunning = false;
    this.wallRunTimer = 0;
    
    // Reset color back to green
    this.setTint(0x00ff00);
  }
  
  private updateWallRunning(delta: number): void {
    if (!this.isWallRunning) return;
    
    this.wallRunTimer += delta;
    const upPressed = this.cursors.up.isDown || this.wasd.W.isDown;
    const body = this.body as MatterJS.BodyType;
    const onGround = this.isOnGround();
    
    // Stop wall running if conditions aren't met
    if (!upPressed || 
        this.wallRunTimer >= this.maxWallRunTime || 
        onGround) {
      this.stopWallRunning();
      return;
    }
    
    // Maintain upward velocity while wall running
    this.setVelocityY(-this.wallRunSpeed);
    
    // Slight horizontal push away from wall for smoother movement
    const pushDirection = this.lastWallSide === 'left' ? 1 : -1;
    this.setVelocityX(body.velocity.x + (pushDirection * 2));
  }
  
  // Power-up system
  addPowerup(powerupType: string): void {
    this.powerups.add(powerupType);
    
    switch (powerupType) {
      case 'speedBoost':
        this.maxSpeed = 450;
        this.scene.time.delayedCall(10000, () => {
          this.maxSpeed = 300;
          this.powerups.delete('speedBoost');
        });
        break;
      case 'doubleJump':
        // Implementation would allow second jump
        break;
      case 'magneticCoins':
        // Implementation would attract coins
        break;
    }
  }
  
  getScore(): number {
    return this.totalScore;
  }
  
  getMomentum(): number {
    return this.momentum;
  }
  
  getTrickCombo(): number {
    return this.trickCombo;
  }
  
  private getTerrainHeightAtX(x: number): number {
    // Find the terrain height at a given X coordinate
    if (x < this.terrainPoints[0][0]) {
      return this.terrainPoints[0][1];
    }
    if (x > this.terrainPoints[this.terrainPoints.length - 1][0]) {
      return this.terrainPoints[this.terrainPoints.length - 1][1];
    }
    
    // Find the two points that bracket this X coordinate
    for (let i = 0; i < this.terrainPoints.length - 1; i++) {
      const [x1, y1] = this.terrainPoints[i];
      const [x2, y2] = this.terrainPoints[i + 1];
      
      if (x >= x1 && x <= x2) {
        // Linear interpolation between the two points
        const t = (x - x1) / (x2 - x1);
        return y1 + (y2 - y1) * t;
      }
    }
    
    return this.terrainPoints[0][1]; // Fallback
  }
  
  private applyGroundFollowing(): void {
    if (!this.groundFollowingEnabled) return;
    
    const body = this.body as MatterJS.BodyType;
    const expectedGroundY = this.getTerrainHeightAtX(this.x);
    const distanceToGround = this.y - expectedGroundY;
    
    // Only apply ground following if:
    // 1. We're close to the expected ground level (within 50px)
    // 2. We're not jumping upward fast (velocity.y < 10)
    // 3. We're moving horizontally (has some X velocity)
    if (distanceToGround < 50 && distanceToGround > -10 && 
        body.velocity.y < 10 && Math.abs(body.velocity.x) > 1) {
      
      // Apply a force to pull toward the terrain surface
      const pullForce = (expectedGroundY + 24 - this.y) * 0.001; // +24 for half player height
      this.applyForce({ x: 0, y: pullForce });
      
      // If we're very close, directly set position for tight ground following
      if (Math.abs(distanceToGround - 24) < 5 && Math.abs(body.velocity.y) < 2) {
        this.setY(expectedGroundY + 24);
        this.setVelocityY(0);
      }
    }
  }
}