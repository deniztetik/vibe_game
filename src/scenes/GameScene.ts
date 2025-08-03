import Phaser from 'phaser';
import { Player } from '../entities/Player';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private platforms!: Phaser.Physics.Matter.Image[];
  private walls!: Phaser.Physics.Matter.Image[];
  private powerups!: Phaser.Physics.Matter.Image[];
  
  // UI elements
  private scoreText!: Phaser.GameObjects.Text;
  private momentumBar!: Phaser.GameObjects.Graphics;
  private comboText!: Phaser.GameObjects.Text;
  
  // Level timer
  private startTime!: number;
  private levelTime = 0;
  
  // Debug mode
  private debugMode = true; // Set to false for production
  
  constructor() {
    super({ key: 'GameScene' });
  }
  
  preload(): void {
    // Create simple colored rectangles as sprites
    this.load.image('platform', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
    this.load.image('wall', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
  }
  
  create(): void {
    this.startTime = this.time.now;
    
    this.createLevel();
    this.createPlayer();
    this.createPowerups();
    this.createUI();
    this.setupCollisions();
    this.setupCamera();
    this.setupDebugControls();
  }
  
  private createLevel(): void {
    this.platforms = [];
    this.walls = [];
    
    // Set world bounds much larger than viewable area
    this.matter.world.setBounds(0, -400, 5000, 1400); // Extended vertically: -400 to 1000
    
    // Ground/terrain with hills and slopes
    this.createTerrain();
    
    // Floating platforms throughout the level
    this.createFloatingPlatforms();
    
    // Wall running sections
    this.createWallRunningSections();
    
    // Parkour challenge areas
    this.createParkourSections();
  }
  
  // Simple ground removed - using terrain instead
  
  private createPlatform(x: number, y: number, width: number, height: number, color: number): Phaser.Physics.Matter.Image {
    const platform = this.matter.add.rectangle(x, y, width, height, { 
      isStatic: true,
      render: { fillStyle: `#${color.toString(16).padStart(6, '0')}` }
    }) as Phaser.Physics.Matter.Image;
    this.platforms.push(platform);
    return platform;
  }
  
  private createWall(x: number, y: number, width: number, height: number, color: number): Phaser.Physics.Matter.Image {
    const wall = this.matter.add.rectangle(x, y, width, height, { 
      isStatic: true,
      render: { fillStyle: `#${color.toString(16).padStart(6, '0')}` }
    }) as Phaser.Physics.Matter.Image;
    this.walls.push(wall);
    return wall;
  }
  
  private createTerrain(): void {
    // Create continuous sloped terrain using polygons
    const groundY = 750;
    
    // Define terrain path as points [x, y]
    const terrainPoints = [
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
    
    this.createSlopedTerrain(terrainPoints, 0x4a4a4a);
  }
  
  private createSlopedTerrain(points: number[][], color: number): void {
    // Create visual representation
    const graphics = this.add.graphics();
    graphics.fillStyle(color);
    graphics.beginPath();
    graphics.moveTo(points[0][0], points[0][1]);
    
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i][0], points[i][1]);
    }
    
    // Close the shape by going to bottom and back to start
    graphics.lineTo(points[points.length - 1][0], 800);
    graphics.lineTo(points[0][0], 800);
    graphics.closePath();
    graphics.fillPath();
    
    // Create very dense collision segments for smooth slopes
    for (let i = 0; i < points.length - 1; i++) {
      const x1 = points[i][0];
      const y1 = points[i][1];
      const x2 = points[i + 1][0];
      const y2 = points[i + 1][1];
      
      const segmentLength = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      
      // Create many small overlapping segments for each slope section
      const numSubSegments = Math.max(3, Math.ceil(segmentLength / 40)); // At least 3, or 1 per 40px
      
      for (let j = 0; j < numSubSegments; j++) {
        const t = j / (numSubSegments - 1);
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t;
        
        // Create small overlapping collision box
        const subSegment = this.matter.add.rectangle(x, y + 60, 60, 120, {
          isStatic: true,
          angle: angle,
          render: { visible: false }
        }) as Phaser.Physics.Matter.Image;
        
        this.platforms.push(subSegment);
      }
    }
  }
  
  private createFloatingPlatforms(): void {
    // Low-mid height platforms for normal gameplay
    this.createPlatform(400, 550, 100, 20, 0x6a6a6a);
    this.createPlatform(800, 450, 120, 20, 0x6a6a6a);
    this.createPlatform(1200, 400, 80, 20, 0x6a6a6a);
    this.createPlatform(1600, 500, 100, 20, 0x6a6a6a);
    this.createPlatform(2000, 350, 150, 20, 0x6a6a6a);
    this.createPlatform(2400, 250, 100, 20, 0x6a6a6a);
    this.createPlatform(2800, 300, 120, 20, 0x6a6a6a);
    this.createPlatform(3200, 400, 100, 20, 0x6a6a6a);
    this.createPlatform(3600, 350, 80, 20, 0x6a6a6a);
    this.createPlatform(4000, 200, 150, 20, 0x6a6a6a);
    this.createPlatform(4400, 300, 200, 20, 0x6a6a6a);
    
    // High altitude platforms to test vertical camera movement
    this.createPlatform(600, 100, 80, 20, 0x8a8a8a); // Very high platform
    this.createPlatform(1000, 50, 100, 20, 0x8a8a8a); // Even higher
    this.createPlatform(1400, 0, 120, 20, 0x8a8a8a); // Near top of world
    this.createPlatform(2200, 80, 150, 20, 0x8a8a8a); // High altitude
    this.createPlatform(3000, 120, 100, 20, 0x8a8a8a); // Sky platform
    this.createPlatform(3800, 60, 120, 20, 0x8a8a8a); // Cloud level
  }
  
  private createWallRunningSections(): void {
    // Strategic wall running opportunities
    this.createWall(600, 400, 20, 200, 0x8a4a4a);
    this.createWall(1100, 500, 20, 150, 0x8a4a4a);
    this.createWall(1700, 350, 20, 250, 0x8a4a4a);
    this.createWall(2300, 200, 20, 300, 0x8a4a4a);
    this.createWall(2900, 300, 20, 200, 0x8a4a4a);
    this.createWall(3500, 250, 20, 350, 0x8a4a4a);
    this.createWall(4100, 150, 20, 400, 0x8a4a4a);
  }
  
  private createParkourSections(): void {
    // Complex parkour challenges throughout the level
    
    // Section 1: Wall jumping sequence
    this.createWall(1000, 400, 20, 100, 0x8a4a4a);
    this.createWall(1080, 350, 20, 120, 0x8a4a4a);
    this.createWall(1160, 300, 20, 140, 0x8a4a4a);
    this.createPlatform(1040, 350, 40, 15, 0x6a6a6a);
    this.createPlatform(1120, 280, 40, 15, 0x6a6a6a);
    
    // Section 2: Mixed wall run and platform sequence
    this.createWall(2700, 200, 20, 300, 0x8a4a4a);
    this.createPlatform(2750, 300, 60, 15, 0x6a6a6a);
    this.createWall(2820, 150, 20, 250, 0x8a4a4a);
    this.createPlatform(2870, 250, 80, 15, 0x6a6a6a);
    
    // Section 3: Vertical challenge near end
    this.createWall(4300, 100, 20, 450, 0x8a4a4a);
    this.createPlatform(4350, 400, 50, 15, 0x6a6a6a);
    this.createPlatform(4420, 300, 50, 15, 0x6a6a6a);
    this.createPlatform(4490, 200, 50, 15, 0x6a6a6a);
    this.createWall(4550, 50, 20, 500, 0x8a4a4a);
  }
  
  private createPlayer(): void {
    this.player = new Player(this, 100, 600);
  }
  
  private createPowerups(): void {
    this.powerups = [];
    
    // Distribute powerups throughout the longer level
    const powerupPositions = [
      { x: 800, y: 600, type: 'speedBoost', color: 0xff4444 },
      { x: 1400, y: 600, type: 'doubleJump', color: 0x44ff44 },
      { x: 2100, y: 600, type: 'magneticCoins', color: 0x4444ff },
      { x: 2800, y: 600, type: 'speedBoost', color: 0xff4444 },
      { x: 3400, y: 600, type: 'doubleJump', color: 0x44ff44 },
      { x: 4200, y: 600, type: 'magneticCoins', color: 0x4444ff },
    ];
    
    powerupPositions.forEach(pos => {
      const powerup = this.matter.add.circle(pos.x, pos.y, 15, {
        isSensor: true, // Makes it a trigger/sensor (no collision)
        render: { fillStyle: `#${pos.color.toString(16).padStart(6, '0')}` },
        label: pos.type // Store type in label instead of setData
      }) as Phaser.Physics.Matter.Image;
      this.powerups.push(powerup);
    });
  }
  
  private setupCamera(): void {
    // Set camera bounds to match expanded world bounds
    this.cameras.main.setBounds(0, -400, 5000, 1400);
    
    // Follow player both horizontally and vertically
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setFollowOffset(-300, 0); // Keep player 300px from left edge, centered vertically
    
    // Set camera zoom and larger deadzone for smoother movement
    this.cameras.main.setZoom(1);
    this.cameras.main.setDeadzone(150, 200); // Larger deadzone for vertical movement
  }
  
  private setupDebugControls(): void {
    if (!this.debugMode) return;
    
    // Add debug button to UI
    const debugButton = this.add.text(16, 320, 'DEBUG: Press T to teleport to start', {
      fontSize: '14px',
      color: '#ff8800',
      backgroundColor: '#000000',
      padding: { x: 8, y: 4 }
    }).setScrollFactor(0);
    
    // Debug controls
    this.input.keyboard!.on('keydown-T', () => {
      this.teleportToStart();
    });
    
    // Add physics debug toggle
    this.input.keyboard!.on('keydown-P', () => {
      this.matter.world.drawDebug = !this.matter.world.drawDebug;
      this.matter.world.debugGraphic.visible = this.matter.world.drawDebug;
    });
  }
  
  private teleportToStart(): void {
    this.player.setPosition(100, 600);
    this.player.setVelocity(0, 0);
    
    // Visual feedback
    this.add.text(this.player.x, this.player.y - 50, 'TELEPORTED', {
      fontSize: '16px',
      color: '#ff8800'
    }).setOrigin(0.5).setDepth(100);
  }
  
  private createUI(): void {
    // Score display - fixed to camera
    this.scoreText = this.add.text(16, 16, 'Score: 0', {
      fontSize: '24px',
      color: '#ffffff'
    }).setScrollFactor(0);
    
    // Combo display
    this.comboText = this.add.text(16, 50, 'Combo: x0', {
      fontSize: '18px',
      color: '#ffff00'
    }).setScrollFactor(0);
    
    // Momentum bar background
    this.add.rectangle(16, 100, 204, 24, 0x333333).setOrigin(0).setScrollFactor(0);
    this.momentumBar = this.add.graphics().setScrollFactor(0);
    
    // Instructions
    this.add.text(16, 140, 
      'Controls:\n' +
      'Arrow Keys/WASD: Move\n' +
      'Up/W + Wall: Wall Run\n' +
      'Space: Jump/Wall Jump\n' +
      'Shift: Dash\n' +
      'Q: Spin Trick\n' +
      'E: Flip Trick\n' +
      'R: Roll Trick', {
      fontSize: '14px',
      color: '#cccccc'
    }).setScrollFactor(0);
    
    // Level timer
    this.add.text(16, 280, 'Time: 0.0s', {
      fontSize: '16px',
      color: '#ffffff'
    }).setName('timerText').setScrollFactor(0);
  }
  
  private setupCollisions(): void {
    // Matter.js collision detection
    this.matter.world.on('collisionstart', (event: any) => {
      for (let i = 0; i < event.pairs.length; i++) {
        const { bodyA, bodyB } = event.pairs[i];
        
        // Check for powerup collection
        const playerBody = this.player.body;
        const powerupBody = this.powerups.find(p => p.body === bodyA || p.body === bodyB);
        
        if ((bodyA === playerBody || bodyB === playerBody) && powerupBody) {
          this.collectPowerup(this.player, powerupBody);
        }
      }
    });
  }
  
  private collectPowerup(player: any, powerup: any): void {
    const powerupType = (powerup.body as MatterJS.BodyType).label;
    this.player.addPowerup(powerupType);
    
    // Visual feedback
    this.add.text(powerup.x, powerup.y - 30, `${powerupType.toUpperCase()}!`, {
      fontSize: '16px',
      color: '#00ff00'
    }).setOrigin(0.5);
    
    // Remove from powerups array and destroy
    const index = this.powerups.indexOf(powerup);
    if (index > -1) {
      this.powerups.splice(index, 1);
    }
    powerup.destroy();
  }
  
  update(time: number, delta: number): void {
    this.player.update(delta);
    this.updateUI();
    this.updateTimer(time);
    
    // Check for level completion (end of the long level)
    if (this.player.x > 4800) {
      this.completeLevel();
    }
  }
  
  private updateUI(): void {
    // Update score
    this.scoreText.setText(`Score: ${this.player.getScore()}`);
    
    // Update combo
    const combo = this.player.getTrickCombo();
    this.comboText.setText(`Combo: x${combo}`);
    if (combo > 1) {
      this.comboText.setColor('#ff4444');
    } else {
      this.comboText.setColor('#ffff00');
    }
    
    // Update momentum bar
    this.momentumBar.clear();
    const momentum = this.player.getMomentum();
    const barWidth = (momentum / 150) * 200; // 150 is max momentum
    
    // Bar color based on momentum level
    let barColor = 0x00ff00; // Green
    if (momentum > 75) barColor = 0xffff00; // Yellow
    if (momentum > 125) barColor = 0xff4444; // Red
    
    this.momentumBar.fillStyle(barColor);
    this.momentumBar.fillRect(18, 102, barWidth, 20);
  }
  
  private updateTimer(time: number): void {
    this.levelTime = (time - this.startTime) / 1000;
    const timerText = this.children.getByName('timerText') as Phaser.GameObjects.Text;
    if (timerText) {
      timerText.setText(`Time: ${this.levelTime.toFixed(1)}s`);
    }
  }
  
  private completeLevel(): void {
    const finalScore = this.calculateFinalScore();
    const rank = this.calculateRank(finalScore);
    
    this.add.text(600, 400, 
      `LEVEL COMPLETE!\n\n` +
      `Final Score: ${finalScore}\n` +
      `Time: ${this.levelTime.toFixed(1)}s\n` +
      `Rank: ${rank}\n\n` +
      `Press R to restart`, {
      fontSize: '24px',
      color: '#ffffff',
      align: 'center'
    }).setOrigin(0.5);
    
    this.input.keyboard!.once('keydown-R', () => {
      this.scene.restart();
    });
  }
  
  private calculateFinalScore(): number {
    const baseScore = this.player.getScore();
    const timeBonus = Math.max(0, 30 - this.levelTime) * 100; // Bonus for fast completion
    return Math.floor(baseScore + timeBonus);
  }
  
  private calculateRank(score: number): string {
    if (score >= 5000) return 'S';
    if (score >= 3000) return 'A';
    if (score >= 2000) return 'B';
    if (score >= 1000) return 'C';
    return 'D';
  }
  
  
  private restartLevel(): void {
    this.scene.restart();
  }
}