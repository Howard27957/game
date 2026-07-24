const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const finalScoreEl = document.getElementById('final-score');

const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const countdownScreen = document.getElementById('countdown-screen');
const countdownText = document.getElementById('countdown-text');
const gameContainer = document.getElementById('game-container');

const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');

// --- 遊戲設定與常數 ---
const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

const FRUIT_TYPES = [
    { emoji: '🍎', score: 10, size: 36 },
    { emoji: '🍌', score: 15, size: 36 },
    { emoji: '🍉', score: 20, size: 36 },
    { emoji: '🍇', score: 15, size: 36 },
    { emoji: '🍓', score: 10, size: 36 },
];

const BASKET_EMOJI = '🧺';
const BASKET_SIZE = 60;
const PLAYER_SPEED = 7;
const INITIAL_LIVES = 3;

// --- 遊戲物件 ---

class Player {
    constructor() {
        this.size = BASKET_SIZE;
        this.x = GAME_WIDTH / 2;
        this.y = GAME_HEIGHT - this.size - 10; // 距離底部 10px
        
        // hit box 可以稍微比字體小一點，讓判定比較寬鬆
        this.width = this.size;
        this.height = this.size;
    }

    draw(ctx) {
        ctx.font = `${this.size}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(BASKET_EMOJI, this.x, this.y);
    }
}

class Fruit {
    constructor(speedMultiplier) {
        const type = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
        this.emoji = type.emoji;
        this.score = type.score;
        this.size = type.size;
        
        // 隨機初始位置
        this.x = this.size + Math.random() * (GAME_WIDTH - this.size * 2);
        this.y = -this.size; // 從畫面上方外面開始
        
        // 速度隨遊戲進度加快 (調慢初始速度)
        this.speed = (1 + Math.random() * 2) * speedMultiplier;
        
        this.markedForDeletion = false;
    }

    update() {
        this.y += this.speed;
        if (this.y > GAME_HEIGHT + this.size) {
            this.markedForDeletion = true; // 掉出畫面外
            return false; // 沒接到
        }
        return true;
    }

    draw(ctx) {
        ctx.font = `${this.size}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.emoji, this.x, this.y);
    }
}

// --- 遊戲主邏輯 ---

let player;
let fruits = [];
let score = 0;
let lives = INITIAL_LIVES;
let gameLoopId;
let isPlaying = false;
let frameCount = 0;
let speedMultiplier = 1;
let fruitSpawnRate = 60; // 幾幀產生一次水果 (60fps 大約 1 秒)

// 按鍵狀態
const keys = {
    ArrowLeft: false,
    ArrowRight: false
};

// 事件監聽
window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key)) {
        keys[e.key] = true;
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) {
        keys[e.key] = false;
    }
});

// 滑鼠/觸控支援 (點擊或拖曳籃子)
canvas.addEventListener('mousemove', (e) => {
    if (!isPlaying) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const mouseX = (e.clientX - rect.left) * scaleX;
    
    player.x = mouseX;
    clampPlayerPosition();
});

canvas.addEventListener('touchmove', (e) => {
    if (!isPlaying) return;
    e.preventDefault(); // 防止滾動
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const touchX = (e.touches[0].clientX - rect.left) * scaleX;
    
    player.x = touchX;
    clampPlayerPosition();
}, { passive: false });


function clampPlayerPosition() {
    // 限制在邊界內 (x 是中心點)
    if (player.x < player.width / 2) player.x = player.width / 2;
    if (player.x > GAME_WIDTH - player.width / 2) player.x = GAME_WIDTH - player.width / 2;
}

function updateHUD() {
    scoreEl.innerText = score;
    livesEl.innerText = '❤️'.repeat(lives);
}

function checkCollision(fruit, player) {
    // 簡單的圓形或矩形碰撞，這裡用距離判定中心點
    const dx = fruit.x - player.x;
    const dy = fruit.y - (player.y + player.height/2); // 調整籃子中心Y
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // 碰撞半徑設定為兩者大小和的一半
    if (distance < (fruit.size/2 + player.size/2)*0.8 ) {
        return true;
    }
    return false;
}

function initGame() {
    player = new Player();
    fruits = [];
    score = 0;
    lives = INITIAL_LIVES;
    frameCount = 0;
    speedMultiplier = 1;
    fruitSpawnRate = 60;
    
    updateHUD();
    
    hud.classList.remove('hidden');
    
    isPlaying = true;
    
    // 開始動畫迴圈
    cancelAnimationFrame(gameLoopId);
    gameLoop();
}

function gameOver() {
    isPlaying = false;
    hud.classList.add('hidden');
    finalScoreEl.innerText = score;
    gameOverScreen.classList.remove('hidden');
}

function gameLoop() {
    if (!isPlaying) return;
    
    // --- 1. 清除畫布 ---
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    
    // --- 2. 更新狀態 ---
    // 玩家移動 (鍵盤)
    if (keys.ArrowLeft) {
        player.x -= PLAYER_SPEED;
    }
    if (keys.ArrowRight) {
        player.x += PLAYER_SPEED;
    }
    clampPlayerPosition();
    
    // 水果生成機制
    frameCount++;
    if (frameCount % fruitSpawnRate === 0) {
        fruits.push(new Fruit(speedMultiplier));
        
        // 隨著時間稍微增加難度
        if (speedMultiplier < 2.5) {
            speedMultiplier += 0.05;
        }
        if (fruitSpawnRate > 30 && frameCount % 300 === 0) {
            fruitSpawnRate -= 2; // 加速生成
        }
    }
    
    // 水果更新與碰撞偵測
    for (let i = fruits.length - 1; i >= 0; i--) {
        const fruit = fruits[i];
        const caught = fruit.update(); // 若回傳 false 代表掉到底部
        
        if (!caught && fruit.markedForDeletion) {
            // 漏接扣血並加入晃動特效
            gameContainer.classList.add('shake');
            setTimeout(() => gameContainer.classList.remove('shake'), 500);

            fruits.splice(i, 1);
            lives--;
            updateHUD();
            
            if (lives <= 0) {
                gameOver();
                return; // 終止這幀
            }
            continue;
        }
        
        // 檢查是否被接住
        if (checkCollision(fruit, player)) {
            score += fruit.score;
            updateHUD();
            fruits.splice(i, 1);
            continue;
        }
    }
    
    // --- 3. 繪製 ---
    player.draw(ctx);
    fruits.forEach(f => f.draw(ctx));
    
    // 請求下一幀
    gameLoopId = requestAnimationFrame(gameLoop);
}

function startCountdown() {
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    countdownScreen.classList.remove('hidden');
    
    let count = 3;
    countdownText.innerText = count;
    
    const interval = setInterval(() => {
        count--;
        if (count > 0) {
            countdownText.innerText = count;
        } else if (count === 0) {
            countdownText.innerText = 'START!';
        } else {
            clearInterval(interval);
            countdownScreen.classList.add('hidden');
            initGame();
        }
    }, 1000);
}

// 綁定按鈕
startBtn.addEventListener('click', startCountdown);
restartBtn.addEventListener('click', startCountdown);
