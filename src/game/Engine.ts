export type Team = 'player' | 'enemy';
export type UnitState = 'idle' | 'walk' | 'attack' | 'mine' | 'return' | 'dead';
export type UnitType = 'miner' | 'melee' | 'archer';
export type Command = 'attack' | 'defend';

export const GROUND_Y = 500;
export const CANVAS_WIDTH = 2400;
export const CANVAS_HEIGHT = 600;

export interface GameStats {
    playerGold: number;
    enemyGold: number;
    playerCastleHp: number;
    playerCastleMaxHp: number;
    enemyCastleHp: number;
    enemyCastleMaxHp: number;
    timeElapsed: number;
    level: number;
    skillPoints: number;
    upgrades: {
        meleeDamage: number;
        meleeHp: number;
        archerDamage: number;
        archerHp: number;
    };
}

export class Castle {
    x: number; y: number; width: number; height: number;
    hp: number; maxHp: number; team: Team;

    constructor(x: number, y: number, team: Team) {
        this.x = x; this.y = y; this.width = 140; this.height = 220;
        this.maxHp = 2000; this.hp = 2000; this.team = team;
    }

    draw(ctx: CanvasRenderingContext2D) {
        ctx.fillStyle = this.team === 'player' ? '#1e3a8a' : '#7f1d1d';
        ctx.fillRect(this.x, this.y - this.height, this.width, this.height);
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4;
        ctx.strokeRect(this.x, this.y - this.height, this.width, this.height);

        ctx.beginPath();
        for (let i = 1; i < 5; i++) {
            ctx.moveTo(this.x, this.y - this.height + i * 44);
            ctx.lineTo(this.x + this.width, this.y - this.height + i * 44);
        }
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(this.x - 10, this.y - this.height);
        ctx.lineTo(this.x + this.width / 2, this.y - this.height - 60);
        ctx.lineTo(this.x + this.width + 10, this.y - this.height);
        ctx.closePath();
        ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.stroke();
    }
}

export class GoldMine {
    x: number; y: number; width: number; height: number;
    constructor(x: number, y: number) {
        this.x = x; this.y = y; this.width = 100; this.height = 80;
    }
    draw(ctx: CanvasRenderingContext2D) {
        ctx.fillStyle = '#d4d4d8';
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + 20, this.y - this.height);
        ctx.lineTo(this.x + 60, this.y - this.height - 20);
        ctx.lineTo(this.x + this.width, this.y - 20);
        ctx.lineTo(this.x + this.width, this.y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(this.x + 30, this.y - 20); ctx.lineTo(this.x + 50, this.y - 60);
        ctx.moveTo(this.x + 60, this.y - 30); ctx.lineTo(this.x + 80, this.y - 50);
        ctx.stroke();
    }
}

export class Unit {
    id: string; x: number; y: number; team: Team; type: UnitType; state: UnitState = 'walk';
    hp: number; maxHp: number; damage: number; speed: number; range: number;
    attackCooldown: number = 0; maxAttackCooldown: number;
    goldCarried: number = 0; mineTimer: number = 0; frame: number = 0; direction: number;
    markedForDeletion: boolean = false;

    constructor(x: number, y: number, team: Team, type: UnitType, engine: GameEngine) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.x = x; this.y = y; this.team = team; this.type = type;
        this.direction = team === 'player' ? 1 : -1;

        const isPlayer = team === 'player';

        if (type === 'miner') {
            this.maxHp = 60; this.damage = 0; this.speed = 90; this.range = 10; this.maxAttackCooldown = 0;
        } else if (type === 'melee') {
            const upgHp = isPlayer ? engine.upgrades.meleeHp : 0;
            const upgDmg = isPlayer ? engine.upgrades.meleeDamage : 0;
            this.maxHp = 150 + (upgHp * 30);
            this.damage = 18 + (upgDmg * 5);
            this.speed = 70; this.range = 40; this.maxAttackCooldown = 1.0;
        } else {
            const upgHp = isPlayer ? engine.upgrades.archerHp : 0;
            const upgDmg = isPlayer ? engine.upgrades.archerDamage : 0;
            this.maxHp = 80 + (upgHp * 15);
            this.damage = 25 + (upgDmg * 6);
            this.speed = 60; this.range = 350; this.maxAttackCooldown = 1.5;
        }

        // Enemy units scale with level
        if (!isPlayer && type !== 'miner') {
            const lvlMultiplier = Math.max(0, engine.level - 1);
            this.maxHp += (lvlMultiplier * 15);
            this.damage += (lvlMultiplier * 3);
        }

        this.hp = this.maxHp;
    }

    update(dt: number, engine: GameEngine) {
        if (this.state === 'dead') { this.markedForDeletion = true; return; }
        this.frame += dt;
        if (this.attackCooldown > 0) this.attackCooldown -= dt;
        if (this.type === 'miner') this.updateMiner(dt, engine);
        else this.updateCombat(dt, engine);
    }

    updateMiner(dt: number, engine: GameEngine) {
        let targetMine = engine.goldMines[0];
        let closestDist = Infinity;
        for (const m of engine.goldMines) {
            const isPlayerMine = m.x < CANVAS_WIDTH / 2;
            if ((this.team === 'player' && isPlayerMine) || (this.team === 'enemy' && !isPlayerMine)) {
                const dist = Math.abs(m.x - this.x);
                if (dist < closestDist) { closestDist = dist; targetMine = m; }
            }
        }
        const mine = targetMine;

        const castle = this.team === 'player' ? engine.playerCastle : engine.enemyCastle;
        const castleX = castle.x + castle.width / 2;

        if (this.state === 'idle' || this.state === 'walk') {
            this.state = 'walk';
            const targetX = mine.x + mine.width / 2;
            this.direction = targetX > this.x ? 1 : -1;
            if (Math.abs(this.x - targetX) < 20) { this.state = 'mine'; this.mineTimer = 2.0; }
            else this.x += this.direction * this.speed * dt;
        } else if (this.state === 'mine') {
            this.mineTimer -= dt;
            if (this.mineTimer <= 0) { this.goldCarried = 15; this.state = 'return'; }
        } else if (this.state === 'return') {
            this.direction = castleX > this.x ? 1 : -1;
            if (Math.abs(this.x - castleX) < 60) {
                if (this.team === 'player') engine.playerGold += this.goldCarried;
                else engine.enemyGold += this.goldCarried;
                engine.addParticle(this.x, this.y - 60, `+${this.goldCarried}G`, '#fbbf24');
                this.goldCarried = 0; this.state = 'walk';
            } else this.x += this.direction * this.speed * dt;
        }
    }

    updateCombat(dt: number, engine: GameEngine) {
        let target: Unit | Castle | null = null;
        let closestDist = Infinity;

        for (const unit of engine.units) {
            if (unit.team !== this.team && unit.state !== 'dead') {
                const dist = Math.abs(unit.x - this.x);
                if (dist < closestDist) { closestDist = dist; target = unit; }
            }
        }

        const enemyCastle = this.team === 'player' ? engine.enemyCastle : engine.playerCastle;
        const castleDist = Math.abs((enemyCastle.x + enemyCastle.width / 2) - this.x);
        if (castleDist < closestDist) { closestDist = castleDist; target = enemyCastle; }

        if (this.team === 'player' && engine.command === 'defend') {
            const defendX = engine.playerCastle.x + engine.playerCastle.width + 60;
            if (this.x > defendX) { this.state = 'walk'; this.direction = -1; this.x += this.direction * this.speed * dt; return; }
            else if (this.x < defendX - 20) { this.state = 'walk'; this.direction = 1; this.x += this.direction * this.speed * dt; return; }
            else { this.state = 'idle'; this.direction = 1; }
        }

        if (this.team === 'enemy' && engine.enemyCommand === 'defend') {
            const defendX = engine.enemyCastle.x - 60;
            if (this.x < defendX) { this.state = 'walk'; this.direction = 1; this.x += this.direction * this.speed * dt; return; }
            else if (this.x > defendX + 20) { this.state = 'walk'; this.direction = -1; this.x += this.direction * this.speed * dt; return; }
            else { this.state = 'idle'; this.direction = -1; }
        }

        if (target) {
            const targetX = target instanceof Castle ? target.x + target.width / 2 : target.x;
            this.direction = targetX > this.x ? 1 : -1;
            if (closestDist <= this.range) {
                this.state = 'attack';
                if (this.attackCooldown <= 0) {
                    this.attackCooldown = this.maxAttackCooldown;
                    if (this.type === 'melee') {
                        target.hp -= this.damage;
                        engine.addParticle(targetX, target.y - 50, `-${this.damage}`, '#ef4444');
                    } else if (this.type === 'archer') {
                        engine.projectiles.push(new Projectile(this.x, this.y - 40, this.direction, this.damage, this.team));
                    }
                    if (target.hp <= 0 && target instanceof Unit) target.state = 'dead';
                }
            } else { this.state = 'walk'; this.x += this.direction * this.speed * dt; }
        } else this.state = 'idle';
    }

    draw(ctx: CanvasRenderingContext2D) {
        ctx.save(); ctx.translate(this.x, this.y); ctx.scale(this.direction, 1);
        ctx.strokeStyle = this.team === 'player' ? '#0f172a' : '#450a0a';
        ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const bounce = this.state === 'walk' ? Math.abs(Math.sin(this.frame * 12)) * 6 : 0;

        ctx.beginPath(); ctx.arc(0, -55 - bounce, 14, 0, Math.PI * 2);
        ctx.fillStyle = this.team === 'player' ? '#f8fafc' : '#fef2f2';
        ctx.fill(); ctx.stroke();

        ctx.beginPath(); ctx.moveTo(0, -41 - bounce); ctx.lineTo(0, -18 - bounce); ctx.stroke();

        const legSwing = this.state === 'walk' ? Math.sin(this.frame * 12) * 18 : 0;
        ctx.beginPath(); ctx.moveTo(0, -18 - bounce); ctx.lineTo(-12 + legSwing, 0);
        ctx.moveTo(0, -18 - bounce); ctx.lineTo(12 - legSwing, 0); ctx.stroke();

        if (this.type === 'miner') {
            const armSwing = this.state === 'mine' ? Math.sin(this.frame * 18) * 25 : (this.state === 'walk' ? -legSwing : 0);
            ctx.beginPath(); ctx.moveTo(0, -35 - bounce); ctx.lineTo(18, -25 - bounce + armSwing); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(18, -25 - bounce + armSwing); ctx.lineTo(28, -40 - bounce + armSwing);
            ctx.moveTo(22, -44 - bounce + armSwing); ctx.lineTo(34, -36 - bounce + armSwing);
            ctx.strokeStyle = '#64748b'; ctx.stroke();
            if (this.goldCarried > 0) {
                ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-12, -30 - bounce, 10, 0, Math.PI * 2); ctx.fill();
            }
        } else if (this.type === 'melee') {
            const armSwing = this.state === 'attack' ? Math.sin(this.frame * 25) * 25 : 0;
            ctx.beginPath(); ctx.moveTo(0, -35 - bounce); ctx.lineTo(18, -30 - bounce + armSwing); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(18, -30 - bounce + armSwing); ctx.lineTo(40, -50 - bounce + armSwing);
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8; ctx.stroke(); ctx.lineWidth = 6;
        } else if (this.type === 'archer') {
            ctx.beginPath(); ctx.moveTo(0, -35 - bounce); ctx.lineTo(18, -35 - bounce); ctx.stroke();
            ctx.beginPath(); ctx.arc(18, -35 - bounce, 20, -Math.PI / 2.5, Math.PI / 2.5);
            ctx.strokeStyle = '#b45309'; ctx.stroke();
        }
        ctx.restore();

        if (this.hp < this.maxHp) {
            const hpPercent = Math.max(0, this.hp / this.maxHp);
            ctx.fillStyle = '#000'; ctx.fillRect(this.x - 20, this.y - 85, 40, 6);
            ctx.fillStyle = '#22c55e'; ctx.fillRect(this.x - 20, this.y - 85, 40 * hpPercent, 6);
        }
    }
}

export class Projectile {
    x: number; y: number; direction: number; damage: number; team: Team; speed: number = 400; markedForDeletion: boolean = false;
    constructor(x: number, y: number, direction: number, damage: number, team: Team) {
        this.x = x; this.y = y; this.direction = direction; this.damage = damage; this.team = team;
    }
    update(dt: number, engine: GameEngine) {
        this.x += this.direction * this.speed * dt;
        for (const unit of engine.units) {
            if (unit.team !== this.team && unit.state !== 'dead') {
                if (Math.abs(unit.x - this.x) < 20) {
                    unit.hp -= this.damage;
                    engine.addParticle(unit.x, unit.y - 50, `-${this.damage}`, '#ef4444');
                    this.markedForDeletion = true;
                    if (unit.hp <= 0) unit.state = 'dead';
                    return;
                }
            }
        }
        const enemyCastle = this.team === 'player' ? engine.enemyCastle : engine.playerCastle;
        if (this.x > enemyCastle.x && this.x < enemyCastle.x + enemyCastle.width) {
            enemyCastle.hp -= this.damage;
            engine.addParticle(this.x, enemyCastle.y - 120, `-${this.damage}`, '#ef4444');
            this.markedForDeletion = true;
        }
        if (this.x < 0 || this.x > CANVAS_WIDTH) this.markedForDeletion = true;
    }
    draw(ctx: CanvasRenderingContext2D) {
        ctx.fillStyle = '#334155'; ctx.fillRect(this.x, this.y, 20 * this.direction, 3);
    }
}

export class Particle {
    x: number; y: number; text: string; color: string; life: number = 1.0; markedForDeletion: boolean = false;
    constructor(x: number, y: number, text: string, color: string) {
        this.x = x; this.y = y; this.text = text; this.color = color;
    }
    update(dt: number) {
        this.y -= 60 * dt; this.life -= dt;
        if (this.life <= 0) this.markedForDeletion = true;
    }
    draw(ctx: CanvasRenderingContext2D) {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color; ctx.font = 'bold 20px Inter, sans-serif';
        ctx.fillText(this.text, this.x, this.y); ctx.globalAlpha = 1.0;
    }
}

export class GameEngine {
    canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
    lastTime: number = 0; animationId: number = 0;
    playerGold: number = 150; enemyGold: number = 150; timeElapsed: number = 0;
    playerCastle: Castle; enemyCastle: Castle; goldMines: GoldMine[];
    units: Unit[] = []; projectiles: Projectile[] = []; particles: Particle[] = [];
    command: Command = 'attack'; enemyCommand: Command = 'attack'; enemyAiTimer: number = 0;
    onUpdateStats: (stats: GameStats) => void; onGameOver: (winner: Team, stats: any) => void;
    isRunning: boolean = false; level: number = 1; passiveGoldTimer: number = 0;
    skillPoints: number = 0;
    upgrades = { meleeDamage: 0, meleeHp: 0, archerDamage: 0, archerHp: 0 };

    constructor(canvas: HTMLCanvasElement, onUpdateStats: (stats: GameStats) => void, onGameOver: (winner: Team, stats: any) => void) {
        this.canvas = canvas; this.ctx = canvas.getContext('2d')!;
        this.onUpdateStats = onUpdateStats; this.onGameOver = onGameOver;
        this.playerCastle = new Castle(80, GROUND_Y, 'player');
        this.enemyCastle = new Castle(CANVAS_WIDTH - 220, GROUND_Y, 'enemy');
        this.goldMines = [
            new GoldMine(this.playerCastle.x + 300, GROUND_Y),
            new GoldMine(this.playerCastle.x + 450, GROUND_Y),
            new GoldMine(this.enemyCastle.x - 300 - 100, GROUND_Y),
            new GoldMine(this.enemyCastle.x - 450 - 100, GROUND_Y)
        ];
        this.spawnUnit('player', 'miner'); this.spawnUnit('player', 'miner');
        this.spawnUnit('enemy', 'miner'); this.spawnUnit('enemy', 'miner');
    }

    start() {
        this.isRunning = true; this.lastTime = performance.now();
        this.loop(this.lastTime);
    }

    stop() {
        this.isRunning = false; cancelAnimationFrame(this.animationId);
    }

    spawnUnit(team: Team, type: UnitType) {
        const castle = team === 'player' ? this.playerCastle : this.enemyCastle;
        let x = castle.x + castle.width / 2;
        const dir = team === 'player' ? 1 : -1;
        if (type === 'archer') x -= dir * 40;
        else if (type === 'melee') x += dir * 40;
        else x += dir * (Math.random() * 40 - 20);
        this.units.push(new Unit(x, GROUND_Y, team, type, this));
    }

    addParticle(x: number, y: number, text: string, color: string) {
        this.particles.push(new Particle(x, y, text, color));
    }

    setCommand(cmd: Command) { this.command = cmd; }

    buyUnit(type: UnitType) {
        const costs = { miner: 50, melee: 100, archer: 150 };
        if (this.playerGold >= costs[type]) {
            this.playerGold -= costs[type]; this.spawnUnit('player', type);
        }
    }

    upgrade(type: keyof GameEngine['upgrades']) {
        if (this.skillPoints > 0) {
            this.skillPoints--;
            this.upgrades[type]++;
        }
    }

    updateEnemyAi(dt: number) {
        this.enemyAiTimer += dt;
        if (this.enemyAiTimer > 2.0) {
            this.enemyAiTimer = 0; this.enemyGold += 8 + (this.level * 2);

            const enemyUnits = this.units.filter(u => u.team === 'enemy');
            const enemyMiners = enemyUnits.filter(u => u.type === 'miner').length;
            const enemyCombat = enemyUnits.filter(u => u.type !== 'miner').length;

            const playerAttackers = this.units.filter(u => u.team === 'player' && u.type !== 'miner' && u.x > CANVAS_WIDTH / 2).length;

            // Smart Commands: defend if outnumbered near base or no army, otherwise attack
            if (playerAttackers > enemyCombat || enemyCombat < 2) {
                this.enemyCommand = 'defend';
            } else {
                this.enemyCommand = 'attack';
            }

            if (enemyMiners < 3 && this.enemyGold >= 50) { this.enemyGold -= 50; this.spawnUnit('enemy', 'miner'); }
            else if (this.enemyGold >= 150 && Math.random() > 0.4) { this.enemyGold -= 150; this.spawnUnit('enemy', 'archer'); }
            else if (this.enemyGold >= 100) { this.enemyGold -= 100; this.spawnUnit('enemy', 'melee'); }
        }
    }

    loop = (currentTime: number) => {
        if (!this.isRunning) return;
        const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1);
        this.lastTime = currentTime; this.timeElapsed += dt;
        this.update(dt); this.draw();

        this.onUpdateStats({
            playerGold: Math.floor(this.playerGold), enemyGold: Math.floor(this.enemyGold),
            playerCastleHp: Math.floor(this.playerCastle.hp), playerCastleMaxHp: this.playerCastle.maxHp,
            enemyCastleHp: Math.floor(this.enemyCastle.hp), enemyCastleMaxHp: this.enemyCastle.maxHp,
            timeElapsed: this.timeElapsed, level: this.level,
            skillPoints: this.skillPoints, upgrades: { ...this.upgrades }
        });

        if (this.enemyCastle.hp <= 0) {
            this.level++;
            this.skillPoints++; // Give a skill point on level up
            this.enemyCastle.maxHp += 1000;
            this.enemyCastle.hp = this.enemyCastle.maxHp;
            this.playerCastle.hp = Math.min(this.playerCastle.maxHp, this.playerCastle.hp + 500);
            for (const unit of this.units) {
                if (unit.team === 'enemy') unit.state = 'dead';
            }
            this.enemyGold += 100 * this.level;
            this.spawnUnit('enemy', 'miner');
            this.addParticle(this.enemyCastle.x + this.enemyCastle.width / 2, this.enemyCastle.y - 150, "LEVEL UP!", "#ef4444");
        }
        else if (this.playerCastle.hp <= 0) { this.stop(); this.onGameOver('enemy', { time: this.timeElapsed, gold: this.playerGold, level: this.level }); return; }

        this.animationId = requestAnimationFrame(this.loop);
    }

    update(dt: number) {
        this.passiveGoldTimer += dt;
        if (this.passiveGoldTimer >= 5.0) {
            this.passiveGoldTimer = 0;
            this.playerGold += 50;
            this.enemyGold += 50;
            this.addParticle(this.playerCastle.x + this.playerCastle.width / 2, this.playerCastle.y - 120, "+50G", "#fbbf24");
            this.addParticle(this.enemyCastle.x + this.enemyCastle.width / 2, this.enemyCastle.y - 120, "+50G", "#fbbf24");
        }
        this.updateEnemyAi(dt);
        for (const unit of this.units) unit.update(dt, this);
        for (const proj of this.projectiles) proj.update(dt, this);
        for (const part of this.particles) part.update(dt);

        for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i].markedForDeletion) this.units.splice(i, 1);
        for (let i = this.projectiles.length - 1; i >= 0; i--) if (this.projectiles[i].markedForDeletion) this.projectiles.splice(i, 1);
        for (let i = this.particles.length - 1; i >= 0; i--) if (this.particles[i].markedForDeletion) this.particles.splice(i, 1);
    }

    draw() {
        this.ctx.fillStyle = '#f8fafc'; this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        this.ctx.fillStyle = '#e6d5b8'; this.ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
        this.ctx.strokeStyle = '#d6c4a5'; this.ctx.lineWidth = 4;
        this.ctx.beginPath(); this.ctx.moveTo(0, GROUND_Y); this.ctx.lineTo(CANVAS_WIDTH, GROUND_Y); this.ctx.stroke();

        this.playerCastle.draw(this.ctx); this.enemyCastle.draw(this.ctx);
        for (const m of this.goldMines) m.draw(this.ctx);
        for (const unit of this.units) unit.draw(this.ctx);
        for (const proj of this.projectiles) proj.draw(this.ctx);
        for (const part of this.particles) part.draw(this.ctx);
    }
}
