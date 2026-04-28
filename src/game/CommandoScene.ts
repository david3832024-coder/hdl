import Phaser from "phaser";

export type ProgressPayload = {
  stage: number;
  score: number;
  cleared: boolean;
  lives: number;
  checkpoint: number;
};

type SceneOptions = {
  onProgress?: (payload: ProgressPayload) => void;
  playerName?: string;
};

type EnemyKind = "soldier" | "drone" | "boss";

type EnemySprite = Phaser.Physics.Arcade.Sprite & {
  hp: number;
  kind: EnemyKind;
  patrolLeft: number;
  patrolRight: number;
  lastShot: number;
  direction: number;
};

const WORLD_WIDTH = 3400;
const WORLD_HEIGHT = 540;
const GROUND_Y = 486;

export class CommandoScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private score = 0;
  private lives = 3;
  private stage = 1;
  private checkpoint = 0;
  private lastFire = 0;
  private ended = false;
  private scoreText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private options: SceneOptions;

  constructor(options: SceneOptions = {}) {
    super("CommandoScene");
    this.options = options;
  }

  preload() {
    this.load.image("background", "/assets/jungle-fortress-bg.png");
    this.load.image("sprites-source", "/assets/commando-spritesheet.png");
  }

  create() {
    this.createTransparentSpriteTexture();
    this.defineFrames();
    this.createAnimations();

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor("#10251d");

    for (let i = 0; i < 3; i += 1) {
      this.add.image(i * 1360, 0, "background").setOrigin(0, 0).setDisplaySize(1360, 766).setScrollFactor(0.75);
    }
    this.add.rectangle(WORLD_WIDTH / 2, 522, WORLD_WIDTH, 46, 0x14211a).setDepth(1);

    this.platforms = this.physics.add.staticGroup();
    this.addPlatform(0, GROUND_Y, WORLD_WIDTH, 64, 0x26392c);
    this.addPlatform(420, 390, 260, 28, 0x435a48);
    this.addPlatform(850, 320, 230, 26, 0x435a48);
    this.addPlatform(1320, 405, 300, 28, 0x435a48);
    this.addPlatform(1900, 345, 280, 28, 0x435a48);
    this.addPlatform(2440, 395, 330, 28, 0x435a48);

    this.player = this.physics.add.sprite(120, 380, "sprites", "hero-run-1");
    this.player.setCollideWorldBounds(true).setDragX(900).setMaxVelocity(320, 820).setScale(1.05);
    this.player.body!.setSize(44, 94).setOffset(24, 22);
    this.player.play("hero-run");

    this.enemies = this.physics.add.group({ allowGravity: true });
    this.bullets = this.physics.add.group({ allowGravity: false });
    this.enemyBullets = this.physics.add.group({ allowGravity: false });
    this.pickups = this.physics.add.group({ allowGravity: true });

    this.spawnEnemies();
    this.spawnPickups();

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.platforms);
    this.physics.add.collider(this.pickups, this.platforms);
    this.physics.add.overlap(this.bullets, this.enemies, this.hitEnemy, undefined, this);
    this.physics.add.overlap(this.enemyBullets, this.player, this.hitPlayer, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.touchEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.pickups, this.collectPickup, undefined, this);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys("W,A,S,D,J,K,SPACE,ENTER") as Record<string, Phaser.Input.Keyboard.Key>;

    this.cameras.main.startFollow(this.player, true, 0.08, 0.08, -120, 80);

    this.scoreText = this.add.text(18, 16, "", {
      fontFamily: "Inter, Arial",
      fontSize: "18px",
      color: "#f2ffe8"
    }).setScrollFactor(0).setDepth(30);
    this.hpText = this.add.text(18, 42, "", {
      fontFamily: "Inter, Arial",
      fontSize: "14px",
      color: "#98e7ff"
    }).setScrollFactor(0).setDepth(30);
    this.statusText = this.add.text(480, 72, "", {
      fontFamily: "Inter, Arial",
      fontSize: "18px",
      color: "#ffffff",
      align: "center",
      backgroundColor: "rgba(13,22,20,0.55)",
      padding: { x: 12, y: 8 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(30);

    this.setStatus("方向键/WASD 移动，空格/J 射击，K 跳跃");
    this.updateHud();
  }

  update(time: number) {
    if (this.ended) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.ENTER)) {
        this.scene.restart();
      }
      return;
    }

    this.handlePlayer(time);
    this.updateEnemies(time);
    this.cleanupProjectiles();
    this.updateCheckpoint();

    if (this.player.x > WORLD_WIDTH - 260 && this.enemies.countActive(true) === 0) {
      this.completeStage();
    }
  }

  private createTransparentSpriteTexture() {
    const source = this.textures.get("sprites-source").getSourceImage() as HTMLImageElement;
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = image.data;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (g > 180 && r < 75 && b < 75) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(image, 0, 0);
    this.textures.addCanvas("sprites", canvas);
  }

  private defineFrames() {
    const texture = this.textures.get("sprites");
    const frames: Array<[string, number, number, number, number]> = [
      ["hero-idle", 48, 34, 94, 128],
      ["hero-run-1", 370, 38, 118, 125],
      ["hero-run-2", 520, 34, 118, 128],
      ["hero-run-3", 686, 34, 122, 128],
      ["hero-fire", 1040, 36, 130, 124],
      ["hero-jump", 520, 206, 108, 114],
      ["soldier-1", 48, 558, 98, 132],
      ["soldier-2", 225, 558, 110, 132],
      ["soldier-fire", 562, 558, 128, 132],
      ["drone-1", 54, 455, 106, 92],
      ["drone-2", 218, 455, 124, 92],
      ["drone-3", 392, 446, 122, 105],
      ["boss-1", 35, 720, 350, 260],
      ["boss-2", 426, 720, 278, 255],
      ["boss-3", 745, 720, 275, 255],
      ["bolt", 1130, 420, 88, 36],
      ["enemy-bolt", 1126, 512, 84, 32],
      ["crate", 1038, 852, 136, 102],
      ["orb", 1246, 834, 112, 122]
    ];

    frames.forEach(([name, x, y, width, height]) => {
      texture.add(name, 0, x, y, width, height);
    });
  }

  private createAnimations() {
    this.anims.create({
      key: "hero-run",
      frames: [
        { key: "sprites", frame: "hero-run-1" },
        { key: "sprites", frame: "hero-run-2" },
        { key: "sprites", frame: "hero-run-3" }
      ],
      frameRate: 9,
      repeat: -1
    });
    this.anims.create({
      key: "drone-hover",
      frames: [
        { key: "sprites", frame: "drone-1" },
        { key: "sprites", frame: "drone-2" },
        { key: "sprites", frame: "drone-3" }
      ],
      frameRate: 6,
      repeat: -1
    });
    this.anims.create({
      key: "boss-pulse",
      frames: [
        { key: "sprites", frame: "boss-1" },
        { key: "sprites", frame: "boss-2" },
        { key: "sprites", frame: "boss-3" }
      ],
      frameRate: 3,
      repeat: -1
    });
  }

  private addPlatform(x: number, y: number, width: number, height: number, color: number) {
    const rect = this.add.rectangle(x + width / 2, y + height / 2, width, height, color).setDepth(3);
    this.physics.add.existing(rect, true);
    this.platforms.add(rect);
    return rect;
  }

  private spawnEnemies() {
    [
      [620, 330, "soldier"],
      [1020, 245, "drone"],
      [1460, 340, "soldier"],
      [1750, 290, "drone"],
      [2180, 285, "soldier"],
      [2620, 330, "drone"],
      [3050, 275, "boss"]
    ].forEach(([x, y, kind]) => this.spawnEnemy(Number(x), Number(y), kind as EnemyKind));
  }

  private spawnEnemy(x: number, y: number, kind: EnemyKind) {
    const frame = kind === "boss" ? "boss-1" : kind === "drone" ? "drone-1" : "soldier-1";
    const enemy = this.enemies.create(x, y, "sprites", frame) as EnemySprite;
    enemy.kind = kind;
    enemy.hp = kind === "boss" ? 24 : kind === "drone" ? 3 : 4;
    enemy.patrolLeft = x - (kind === "boss" ? 30 : 120);
    enemy.patrolRight = x + (kind === "boss" ? 30 : 120);
    enemy.lastShot = 0;
    enemy.direction = -1;
    enemy.setCollideWorldBounds(true);

    if (kind === "boss") {
      enemy.setScale(0.85).setImmovable(true).play("boss-pulse");
      enemy.body!.setSize(210, 205).setOffset(40, 35);
    } else if (kind === "drone") {
      enemy.setScale(0.9).play("drone-hover");
      (enemy.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      enemy.body!.setSize(70, 55).setOffset(18, 20);
    } else {
      enemy.setScale(1.0);
      enemy.body!.setSize(56, 100).setOffset(22, 24);
    }
  }

  private spawnPickups() {
    const crate = this.pickups.create(1180, 270, "sprites", "crate") as Phaser.Physics.Arcade.Sprite;
    crate.setScale(0.55).setData("kind", "health");
    crate.body!.setSize(90, 60).setOffset(20, 26);

    const orb = this.pickups.create(2320, 310, "sprites", "orb") as Phaser.Physics.Arcade.Sprite;
    orb.setScale(0.58).setData("kind", "score");
    orb.body!.setSize(64, 78).setOffset(24, 24);
  }

  private handlePlayer(time: number) {
    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    const jump = Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.keys.W) || Phaser.Input.Keyboard.JustDown(this.keys.K);
    const fire = this.cursors.space.isDown || this.keys.SPACE.isDown || this.keys.J.isDown;

    if (left) {
      this.player.setVelocityX(-250).setFlipX(true);
      if (this.player.body!.blocked.down) this.player.play("hero-run", true);
    } else if (right) {
      this.player.setVelocityX(250).setFlipX(false);
      if (this.player.body!.blocked.down) this.player.play("hero-run", true);
    } else {
      this.player.setVelocityX(0);
      if (this.player.body!.blocked.down) this.player.setTexture("sprites", "hero-idle");
    }

    if (jump && this.player.body!.blocked.down) {
      this.player.setVelocityY(-510);
      this.player.setTexture("sprites", "hero-jump");
    }

    if (!this.player.body!.blocked.down) {
      this.player.setTexture("sprites", "hero-jump");
    }

    if (fire && time > this.lastFire + 190) {
      this.firePlayerBullet();
      this.lastFire = time;
    }
  }

  private firePlayerBullet() {
    this.player.setTexture("sprites", "hero-fire");
    const direction = this.player.flipX ? -1 : 1;
    const bullet = this.bullets.create(this.player.x + direction * 48, this.player.y - 18, "sprites", "bolt") as Phaser.Physics.Arcade.Sprite;
    bullet.setScale(0.55).setFlipX(direction < 0).setVelocityX(620 * direction).setData("damage", 1);
    bullet.body!.setSize(76, 16).setOffset(4, 10);
  }

  private updateEnemies(time: number) {
    this.enemies.children.iterate((item) => {
      const enemy = item as EnemySprite;
      if (!enemy.active) return true;

      const distance = Math.abs(this.player.x - enemy.x);
      enemy.setFlipX(this.player.x < enemy.x);

      if (enemy.kind === "drone") {
        enemy.y += Math.sin(time / 260 + enemy.x) * 0.45;
        enemy.x += enemy.direction * 1.1;
      } else if (enemy.kind === "boss") {
        enemy.setVelocityX(0);
      } else {
        enemy.setVelocityX(enemy.direction * 65);
      }

      if (enemy.x < enemy.patrolLeft) enemy.direction = 1;
      if (enemy.x > enemy.patrolRight) enemy.direction = -1;

      if (distance < (enemy.kind === "boss" ? 740 : 520) && time > enemy.lastShot + (enemy.kind === "boss" ? 650 : 1450)) {
        this.fireEnemyBullet(enemy);
        enemy.lastShot = time;
      }

      return true;
    });
  }

  private fireEnemyBullet(enemy: EnemySprite) {
    const direction = this.player.x < enemy.x ? -1 : 1;
    const frame = enemy.kind === "boss" ? "enemy-bolt" : "enemy-bolt";
    const bullet = this.enemyBullets.create(enemy.x + direction * 38, enemy.y - 12, "sprites", frame) as Phaser.Physics.Arcade.Sprite;
    bullet.setScale(enemy.kind === "boss" ? 0.7 : 0.46).setFlipX(direction < 0).setVelocityX((enemy.kind === "boss" ? 360 : 260) * direction);
    bullet.setVelocityY(enemy.kind === "boss" ? Phaser.Math.Between(-80, 80) : 0);
    bullet.body!.setSize(70, 14).setOffset(8, 8);
  }

  private hitEnemy(
    bulletObject: unknown,
    enemyObject: unknown
  ) {
    const bullet = bulletObject as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObject as EnemySprite;
    bullet.destroy();
    enemy.hp -= bullet.getData("damage") ?? 1;
    this.cameras.main.shake(45, 0.002);

    if (enemy.hp <= 0) {
      this.score += enemy.kind === "boss" ? 2500 : enemy.kind === "drone" ? 450 : 300;
      this.addExplosion(enemy.x, enemy.y, enemy.kind === "boss" ? 62 : 30);
      enemy.destroy();
      this.updateHud();
    } else {
      enemy.setTintFill(0xffffff);
      this.time.delayedCall(55, () => enemy.clearTint());
    }
  }

  private hitPlayer(
    _playerObject: unknown,
    bulletObject: unknown
  ) {
    const bullet = bulletObject as Phaser.Physics.Arcade.Sprite;
    bullet.destroy();
    this.damagePlayer();
  }

  private touchEnemy() {
    this.damagePlayer();
  }

  private damagePlayer() {
    if (this.player.getData("invulnerable")) return;
    this.lives -= 1;
    this.updateHud();
    this.cameras.main.shake(120, 0.006);
    this.player.setData("invulnerable", true).setTint(0xff7777);
    this.time.delayedCall(900, () => {
      this.player.setData("invulnerable", false).clearTint();
    });

    if (this.lives <= 0) {
      this.gameOver();
    } else {
      this.player.setPosition(Math.max(120, this.checkpoint), 360);
      this.player.setVelocity(0, 0);
    }
  }

  private collectPickup(
    playerObject: unknown,
    pickupObject: unknown
  ) {
    const pickup = pickupObject as Phaser.Physics.Arcade.Sprite;
    const kind = pickup.getData("kind");
    if (kind === "health") {
      this.lives = Math.min(5, this.lives + 1);
      this.setStatus("补给到手，生命 +1");
    } else {
      this.score += 900;
      this.setStatus("能量核心回收，分数 +900");
    }
    pickup.destroy();
    this.updateHud();
  }

  private addExplosion(x: number, y: number, radius: number) {
    const blast = this.add.circle(x, y, radius, 0x70e7ff, 0.8).setDepth(20);
    this.tweens.add({
      targets: blast,
      scale: 1.8,
      alpha: 0,
      duration: 240,
      ease: "Quad.easeOut",
      onComplete: () => blast.destroy()
    });
  }

  private cleanupProjectiles() {
    [...this.bullets.getChildren(), ...this.enemyBullets.getChildren()].forEach((item) => {
      const sprite = item as Phaser.Physics.Arcade.Sprite;
      if (sprite.x < this.cameras.main.scrollX - 160 || sprite.x > this.cameras.main.scrollX + 1120 || sprite.y < -100 || sprite.y > 650) {
        sprite.destroy();
      }
    });
  }

  private updateCheckpoint() {
    const checkpoint = Math.floor(this.player.x / 600) * 600;
    if (checkpoint > this.checkpoint) {
      this.checkpoint = checkpoint;
      this.options.onProgress?.({
        stage: this.stage,
        score: this.score,
        cleared: false,
        lives: this.lives,
        checkpoint: this.checkpoint
      });
    }
  }

  private completeStage() {
    this.ended = true;
    this.score += this.lives * 500;
    this.player.setVelocity(0, 0);
    this.updateHud();
    this.setStatus("第一关突破成功！按 Enter 重新挑战");
    this.options.onProgress?.({
      stage: this.stage,
      score: this.score,
      cleared: true,
      lives: this.lives,
      checkpoint: WORLD_WIDTH
    });
  }

  private gameOver() {
    this.ended = true;
    this.player.setTint(0x333333).setVelocity(0, 0);
    this.setStatus("任务失败。按 Enter 重新开始");
    this.options.onProgress?.({
      stage: this.stage,
      score: this.score,
      cleared: false,
      lives: 0,
      checkpoint: this.checkpoint
    });
  }

  private updateHud() {
    this.scoreText.setText(`SCORE ${this.score.toString().padStart(5, "0")}  LIFE ${this.lives}`);
    this.hpText.setText(`${this.options.playerName ?? "PLAYER"} / STAGE ${this.stage}`);
  }

  private setStatus(message: string) {
    this.statusText?.setText(message);
    this.time.delayedCall(2600, () => {
      if (this.statusText?.text === message && !this.ended) {
        this.statusText.setText("");
      }
    });
  }
}
