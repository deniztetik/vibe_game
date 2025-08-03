# Momentum Platformer Game - Claude Memory

## Project Overview

This is a momentum-based sidescroller platformer designed to run in the browser, featuring:
- **Hybrid gameplay**: Combines Mario-style precise platforming with Sonic-style momentum physics
- **Parkour elements**: Wall running, wall jumping, tricks, and aerial maneuvers
- **Scoring system**: Performance-based ranking with combo multipliers
- **TypeScript + Phaser.js**: Modern web game development stack
- **Steam-ready**: Designed for eventual publishing via Electron wrapper

## Current Implementation Status

### Core Systems ✅
- **Physics Engine**: Matter.js (switched from Arcade Physics for true slope collision)
- **Movement System**: Force-based acceleration with momentum building
- **Camera**: Sidescrolling with vertical follow, expanded world bounds (5000x1400)
- **Ground Following**: Custom terrain-following system to prevent popping off slopes

### Movement & Controls ✅
- **Basic Movement**: Arrow keys/WASD, responsive acceleration (0.5 force)
- **Jumping**: Space key, works on any platform (velocity-based ground detection)
- **Wall Running**: Up/W + wall contact, 2-second duration, visual feedback (blue tint)
- **Dash**: Shift key, cooldown-based, momentum boost
- **Max Speed**: 25 units with conservative momentum bonuses

### Terrain System ✅
- **Sloped Hills**: Matter.js polygon collision with visual graphics overlay
- **Ground Following**: Custom system using terrain point interpolation
- **Dense Collision**: Multiple overlapping segments prevent gaps
- **Terrain Data**: Stored points from flat start through hills, valleys, to final climb

### Trick & Scoring System ✅
- **Tricks**: Spin (Q), Flip (E), Roll (R), plus automatic wall jump/run/dash tricks
- **Combo System**: Chain tricks within 1-second window for multipliers
- **Momentum Scoring**: Higher momentum = higher trick scores
- **Air Time Bonus**: Longer air time increases score multipliers
- **Ranking**: S/A/B/C/D ranks based on final score + time bonus

### Level Design ✅
- **Terrain**: Hills, valleys, gaps, flat sections for speed building
- **Platforms**: Ground-level and high-altitude floating platforms
- **Wall Running Sections**: Strategic walls for vertical parkour
- **Parkour Challenges**: Wall jump sequences, mixed terrain sections
- **Powerups**: Speed boost, double jump, magnetic coins (Matter.js sensors)

### Debug Features ✅
- **Debug Mode**: Toggle with `debugMode = true/false`
- **Teleport**: T key returns to start position
- **Physics Debug**: P key toggles Matter.js collision visualization
- **Console Logging**: Available for movement/physics debugging

## Technical Architecture

### File Structure
```
/src
  /entities
    Player.ts - Main player class with physics, movement, tricks
  /scenes  
    GameScene.ts - Level creation, camera, UI, collision handling
  main.ts - Phaser configuration, Matter.js setup
```

### Key Technical Decisions

#### Physics Engine Migration
- **Started with**: Arcade Physics (simple, fast)
- **Migrated to**: Matter.js (true polygon collision for slopes)
- **Reason**: Arcade Physics couldn't handle sloped terrain properly
- **Challenge**: Required complete rewrite of movement and collision systems

#### Ground Following Solution
- **Problem**: Player would "pop off" slopes at high speeds due to collision edge cases
- **Solution**: Custom terrain-following system with point interpolation
- **Implementation**: Stores terrain points, calculates expected ground height, applies gentle forces
- **Result**: Smooth slope traversal without collision system fighting

#### Movement Tuning
- **Acceleration**: 0.5 force units (user-tuned for responsiveness)
- **Max Speed**: 25 units base, +10 momentum bonus when grounded
- **Friction**: Ground 0.5, Air 0.05 (prevents wild air acceleration)
- **Ground Detection**: `Math.abs(velocity.y) < 1` (works on any platform)

### Current Issues Resolved
1. ✅ **Slow Movement**: Increased acceleration from 0.02 to 0.5
2. ✅ **Jumping on Platforms**: Fixed ground detection to work universally  
3. ✅ **Slope Collision**: Implemented custom ground-following system
4. ✅ **Camera Bounds**: Expanded to -400 to 1000 vertically for high jumps
5. ✅ **Matter.js Integration**: Converted all systems from Arcade to Matter.js

## Controls
- **Movement**: Arrow Keys or WASD
- **Jump**: Space (works on any surface)
- **Wall Run**: Up/W while touching wall with sufficient speed
- **Dash**: Shift (cooldown-based)
- **Tricks**: Q (Spin), E (Flip), R (Roll)
- **Debug**: T (teleport), P (physics debug)

## Development Notes

### For Future Sessions
- **Momentum system** is intentionally conservative to prevent "flying around"
- **Ground following** can be disabled by setting `groundFollowingEnabled = false`
- **Terrain points** in Player.ts must match those in GameScene.ts for ground following
- **Debug mode** should be disabled for production (`debugMode = false`)

### Potential Enhancements
- More powerup types and effects
- Additional level sections or multiple levels  
- Enhanced particle effects and visual polish
- Sound effects and music integration
- More sophisticated trick combinations
- Steam integration features (achievements, leaderboards)

### Performance Considerations
- Dense collision system uses many physics bodies - monitor performance on lower-end devices
- Matter.js debug rendering should be disabled in production
- Ground following system adds computation each frame but is optimized with early exits

## Build & Development
- **Dev Server**: `npm run dev` (Vite + TypeScript hot reload)
- **Build**: `npm run build` (TypeScript compilation + Vite bundling)
- **Type Check**: `npm run typecheck`
- **Framework**: Phaser 3.70.0 with Matter.js physics

This represents a solid foundation for a momentum-based platformer with unique parkour elements and smooth slope physics.