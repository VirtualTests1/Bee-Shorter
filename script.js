// Author   : Wildy Sheverando
// Contact  : hai@shiwildy.com
// License  : MIT License
// Repo     : https://github.com/shiwildy/Bee-Shorter.git

// Inisialisasi
var canvas = document.getElementById("gameCanvas");
var context = canvas.getContext("2d");

// konfigurasi lebah
var beeSize = 80;
var beeSpeed = 0.1;
var beeScore = 0;
var beeLevel = 1;
var beeShielded = false;
var beeImage = new Image();
beeImage.src = "assets/beeenemy.png";
var bees = [];
var shieldCount = 0; // Tambahkan variabel shieldCount

// konfigurasi pistol
var pistolSize = 60;
var pistolImage = new Image();
pistolImage.src = "assets/pistol.png";
var pistol = {
    x: canvas.width / 2 - pistolSize / 2,
    y: canvas.height - pistolSize,
    size: pistolSize,
};

// konfigurasi peluru pistol
var bulletSize = 30;
var bulletSpeed = 5;
var bulletVisible = false;
var bulletImage = new Image();
bulletImage.src = "assets/bullet.png";
var bullet = {
    x: 0,
    y: 0,
    size: bulletSize,
};

// konfigurasi peluru lebah
var beeBulletSize = 30;
var beeBulletSpeed = 1;
var beeBulletVisible = false;
var beeBulletImage = new Image();
beeBulletImage.src = "assets/bullet-bee.png";
var beeBullet = {
    x: 0,
    y: 0,
    size: beeBulletSize,
};

// declare keys
var keys = {};

// Game state variables
var gameInterval = null;
var isPaused = false;
var isGameOver = false;
var isFirstVisit = true;

// Particle system
var particles = [];
var MAX_PARTICLES = 200; // 限制最大粒子数量

// Particle class - 使用对象字面量提高性能
function createParticle(x, y, color, velocityX, velocityY, size, life) {
    return {
        x: x,
        y: y,
        color: color,
        velocityX: velocityX,
        velocityY: velocityY,
        size: size,
        life: life,
        maxLife: life
    };
}

// Create particles - 优化版
function createParticles(x, y, color, count = 15, type = "explosion") {
    // 限制单次创建的粒子数量
    count = Math.min(count, 30);
    
    // 如果粒子数量已经超过最大值，移除最早的粒子
    if (particles.length + count > MAX_PARTICLES) {
        particles.splice(0, particles.length + count - MAX_PARTICLES);
    }
    
    for (var i = 0; i < count; i++) {
        var angle = (Math.PI * 2 * i) / count;
        var speed = Math.random() * 3 + 1;
        var velocityX = Math.cos(angle) * speed;
        var velocityY = Math.sin(angle) * speed;
        var size = Math.random() * 4 + 2;
        var life = Math.random() * 25 + 15;
        
        if (type === "score") {
            velocityX = (Math.random() - 0.5) * 2;
            velocityY = -Math.random() * 2 - 1;
            size = Math.random() * 6 + 3;
            life = Math.random() * 30 + 20;
        }
        
        particles.push(createParticle(x, y, color, velocityX, velocityY, size, life));
    }
}

// Update all particles - 优化版
function updateParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.x += p.velocityX;
        p.y += p.velocityY;
        p.life--;
        p.size *= 0.95;
        
        if (p.life <= 0 || p.size <= 0.5) {
            particles.splice(i, 1);
        }
    }
}

// Draw all particles - 优化版，避免频繁的 save/restore
function drawParticles() {
    if (particles.length === 0) return;
    
    context.save();
    for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        context.globalAlpha = p.life / p.maxLife;
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
    }
    context.restore();
}

// Mendeteksi tombol yang ditekan - 优化版，确保即时响应
window.addEventListener("keydown", function (event) {
    // 使用 event.key 提高可读性
    var key = event.key;
    var keyCode = event.keyCode;
    
    // 防止空格键滚动页面
    if (keyCode === 32 || key === " ") {
        event.preventDefault();
        event.stopPropagation();
    }
    
    keys[keyCode] = true;
    
    // 空格键射击 - 优先处理，确保即时响应
    if ((keyCode === 32 || key === " ") && !isPaused && !isGameOver) {
        if (!bulletVisible) {
            shoot();
        }
        return; // 优先处理射击，避免其他逻辑干扰
    }
    
    // P键暂停
    if (keyCode === 80 || key === "p" || key === "P") {
        if (!isGameOver) {
            togglePause();
        }
    }
});

// konfigurasi keyup key
window.addEventListener("keyup", function (event) {
    delete keys[event.keyCode];
});

// Membuat lebah
function createBees() {
    var rowCount = 6;
    var startX = 100;
    var startY = 50;
    var paddingX = 80;
    var paddingY = 60;

    for (var row = 0; row < rowCount; row++) {
        for (var col = 0; col < rowCount - row; col++) {
        var bee = {
            x: startX + col * paddingX + (row * paddingX) / 2,
            y: startY + row * paddingY,
            size: beeSize,
            direction: 1,
            shooting: false,
            shielded: false,
        };
        bees.push(bee);
        }
    }
}

// Membuat latar belakang
function drawBackground() {
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);
}

// Membuat lebah
function drawBees() {
    for (var i = 0; i < bees.length; i++) {
        var bee = bees[i];
        context.drawImage(beeImage, bee.x, bee.y, bee.size, bee.size);
    }
}

// Membuat pistol
function drawPistol() {
    context.drawImage(pistolImage, pistol.x, pistol.y, pistol.size, pistol.size);
    var lineY = pistol.y - 5;
    context.beginPath();
    context.moveTo(0, lineY);
    context.lineTo(canvas.width, lineY);
    context.strokeStyle = "red";
    context.lineWidth = 2;
    context.stroke();
}

// Membuat peluru
function drawBullet() {
    if (bulletVisible) {
        context.drawImage(
        bulletImage,
        bullet.x,
        bullet.y,
        bullet.size,
        bullet.size
        );
    }
}

// Membuat peluru lebah
function drawBeeBullet() {
    if (beeBulletVisible) {
        context.drawImage(
        beeBulletImage,
        beeBullet.x,
        beeBullet.y,
        beeBullet.size,
        beeBullet.size
        );
    }
}

// di gunakan untuk mengupdate poisisi peluru dari lebah
function updateBeeBulletPosition() {
    if (beeBulletVisible) {
        beeBullet.y += beeBulletSpeed;
        if (beeBullet.y > canvas.height) {
            beeBulletVisible = false;
        }
    }
}

// Mengupdate posisi lebah
function updateBeePosition() {
    for (var i = 0; i < bees.length; i++) {
        var bee = bees[i];
        if (beeLevel > 1) {
            bee.y += beeSpeed * bee.direction;
        }
        if (bee.y + bee.size >= canvas.height) {
            // Jika lebah mencapai bagian bawah, game berakhir
            endGame();
        }

        if (beeLevel === 2) {
            bee.x += beeSpeed * bee.direction;
            if (bee.x <= 0 || bee.x + bee.size >= canvas.width) {
                bee.direction *= -1;
            }
        }

        if (beeLevel === 4 && !beeBulletVisible && Math.random() < 0.01) {
            var randomBee = bees[Math.floor(Math.random() * bees.length)];
            createBeeBullet(randomBee);
            shootBeeBullet(randomBee);
        }
    }
}

// Memeriksa tabrakan antara lebah dan peluru
function checkCollision() {
    for (var i = 0; i < bees.length; i++) {
        var bee = bees[i];

        // validasi bahwa bullet visible dan bullet datanya sudah benar
        if (
            bulletVisible &&
            bullet.x < bee.x + bee.size &&
            bullet.x + bullet.size > bee.x &&
            bullet.y < bee.y + bee.size &&
            bullet.y + bullet.size > bee.y
        ) {
            if (beeShielded) {
                var backgroundSound = document.getElementById("shootSound");
                backgroundSound.currentTime = 0;
                backgroundSound.play();
                bee.shielded = false;
                shieldCount--;
                if (shieldCount === 0) {
                    beeShielded = false;
                }
                beeScore += 100;
                // Particle effect for shield hit
                createParticles(bee.x + bee.size / 2, bee.y + bee.size / 2, "#FFD700", 15, "score");
            } else if (!beeShielded) {
                var backgroundSound = document.getElementById("shootSound");
                backgroundSound.currentTime = 0;
                backgroundSound.play();
                beeScore += 100;
                bees.splice(i, 1);
                // Particle effect for bee hit
                createParticles(bee.x + bee.size / 2, bee.y + bee.size / 2, "#FF6347", 25, "explosion");
            }
            bulletVisible = false;
            resetBullet();
            break;
        }

        // validasi bahwa beelevel sudah 4 jika sudah dan semua lebah udh habis maka endgame
        if (
            beeLevel === 4 &&
            beeBulletVisible &&
            beeBullet.x < pistol.x + pistol.size &&
            beeBullet.x + beeBullet.size > pistol.x &&
            beeBullet.y < pistol.y + pistol.size &&
            beeBullet.y + beeBullet.size > pistol.y
        ) {
            endGame();
        }
    }
}

// Memperbarui level permainan
function updateLevel() {
    if (beeScore >= 200 && beeLevel === 1) {
        beeLevel = 2;
        // Particle effect for level up
        createParticles(canvas.width / 2, canvas.height / 2, "#00FF00", 40, "score");
    } else if (beeScore >= 400 && beeLevel === 2) {
        beeLevel = 3;
        beeShielded = true;
        shieldCount = 2; // Set jumlah shieldCount menjadi 2
        // Particle effect for level up
        createParticles(canvas.width / 2, canvas.height / 2, "#00FF00", 40, "score");
    } else if (beeScore >= 600 && beeLevel === 3) {
        beeLevel = 4;
        // Particle effect for level up
        createParticles(canvas.width / 2, canvas.height / 2, "#00FF00", 40, "score");
    } else if (bees.length === 0 && beeLevel === 4) {
        clearInterval(gameInterval);
        drawGameWin();
    }
}

// Mengupdate posisi peluru
function updateBulletPosition() {
    if (bulletVisible) {
        bullet.y -= bulletSpeed;
        if (bullet.y < 0) {
            bulletVisible = false;
            resetBullet();
        }
    }
}

// function untuk membuat bullet pada lebah
function createBeeBullet(bee) {
    beeBullet = {
        x: bee.x + bee.size / 2 - beeBullet.size / 2,
        y: bee.y + bee.size,
        size: beeBulletSize,
    };
    bee.shooting = true;
    beeBulletVisible = true;
}

// Mengatur ulang posisi peluru
function resetBullet() {
    bullet.x = pistol.x + pistol.size / 2 - bullet.size / 2;
    bullet.y = pistol.y - bullet.size;
}

// Menembak
function shoot() {
    bulletVisible = true;
    bullet.x = pistol.x + pistol.size / 2 - bullet.size / 2;
    bullet.y = pistol.y - bullet.size;
}

// Menembak peluru lebah
function shootBeeBullet(bee) {
    beeBulletVisible = true;
    beeBullet.x = bee.x + bee.size / 2 - beeBullet.size / 2;
    beeBullet.y = bee.y + bee.size;
}

// Melakukan tembakan otomatis
function autoShoot() {
    if (Math.random() < 0.02 && !bulletVisible && !isPaused && !isGameOver) {
        shoot();
    }
}

// Membuat output score yang didapat
function drawScore() {
    context.fillStyle = "#000000";
    context.font = "20px Arial";
    context.fillText("Score: " + beeScore, 20, 30);
    context.fillText("Level: " + beeLevel, 20, 60);
}

// Berfungsi untuk mengerakan pistol
function movePistol() {
    if (37 in keys) {
        // tombol left
        pistol.x -= 5;
        if (pistol.x < 0) {
            pistol.x = 0;
        }
    }
    if (39 in keys) {
        // tombol right
        pistol.x += 5;
        if (pistol.x + pistol.size > canvas.width) {
            pistol.x = canvas.width - pistol.size;
        }
    }
}

// Pause/Resume functions
function togglePause() {
    if (isGameOver) return;
    
    isPaused = !isPaused;
    var pauseButton = document.getElementById("pauseButton");
    var pauseMenu = document.getElementById("pauseMenu");
    
    if (isPaused) {
        pauseButton.textContent = "Resume";
        pauseMenu.classList.remove("hidden");
        // Pause background sound
        var backgroundSound = document.getElementById("backgroundSound");
        backgroundSound.pause();
    } else {
        pauseButton.textContent = "Pause";
        pauseMenu.classList.add("hidden");
        // Resume background sound
        var backgroundSound = document.getElementById("backgroundSound");
        backgroundSound.play();
    }
}

// Leaderboard functions
function getLeaderboard() {
    var leaderboard = localStorage.getItem("beeShooterLeaderboard");
    return leaderboard ? JSON.parse(leaderboard) : [];
}

function saveLeaderboard(leaderboard) {
    localStorage.setItem("beeShooterLeaderboard", JSON.stringify(leaderboard));
}

function addScoreToLeaderboard(name, score) {
    var leaderboard = getLeaderboard();
    leaderboard.push({ name: name, score: score });
    leaderboard.sort(function(a, b) { return b.score - a.score; });
    leaderboard = leaderboard.slice(0, 5);
    saveLeaderboard(leaderboard);
    return leaderboard;
}

function displayLeaderboard(containerId, showFull = false) {
    var leaderboard = getLeaderboard();
    var listElement = document.getElementById(containerId);
    
    if (listElement) {
        listElement.innerHTML = "";
        
        if (leaderboard.length === 0) {
            var emptyItem = document.createElement("li");
            emptyItem.textContent = "No scores yet";
            emptyItem.className = "text-gray-400";
            listElement.appendChild(emptyItem);
        } else {
            for (var i = 0; i < leaderboard.length; i++) {
                var entry = leaderboard[i];
                var listItem = document.createElement("li");
                listItem.className = "mb-1";
                
                var rankText = "";
                if (i === 0) rankText = "🥇 ";
                else if (i === 1) rankText = "🥈 ";
                else if (i === 2) rankText = "🥉 ";
                else rankText = (i + 1) + ". ";
                
                listItem.textContent = rankText + entry.name + ": " + entry.score;
                listElement.appendChild(listItem);
            }
        }
    }
}

// Menggambar pesan akhir
function drawGameOver() {
    isGameOver = true;
    context.fillStyle = "black";
    context.font = "40px Arial";
    context.fillText("Game Over", canvas.width / 2 - 100, canvas.height / 2);
    document.getElementById("tryAgainButton").classList.remove("hidden");
    var gameOverSound = new Audio("assets/gameover.mp3");
    gameOverSound.play();
    var backgroundSound = document.getElementById("backgroundSound");
    backgroundSound.pause();
    
    // Particle effect for game over
    createParticles(canvas.width / 2, canvas.height / 2, "#FF0000", 50, "explosion");
    
    // Show game over leaderboard
    showGameOverLeaderboard(false);
}

// Menggambar pesan kemenangan
function drawGameWin() {
    isGameOver = true;
    context.fillStyle = "black";
    context.font = "40px Arial";
    context.fillText("You Win!", canvas.width / 2 - 80, canvas.height / 2);
    document.getElementById("tryAgainButton").classList.remove("hidden");
    var winSound = new Audio("assets/win.mp3");
    winSound.play();
    var backgroundSound = document.getElementById("backgroundSound");
    backgroundSound.pause();
    
    // Particle effect for win
    createParticles(canvas.width / 2, canvas.height / 2, "#FFD700", 60, "explosion");
    
    // Show game over leaderboard
    showGameOverLeaderboard(true);
}

function showGameOverLeaderboard(isWin) {
    var gameOverLeaderboard = document.getElementById("gameOverLeaderboard");
    var gameOverTitle = document.getElementById("gameOverTitle");
    var finalScore = document.getElementById("finalScore");
    var nameInputContainer = document.getElementById("nameInputContainer");
    var pauseButton = document.getElementById("pauseButton");
    var leaderboard = document.getElementById("leaderboard");
    
    gameOverLeaderboard.classList.remove("hidden");
    gameOverTitle.textContent = isWin ? "You Win!" : "Game Over";
    finalScore.textContent = "Your Score: " + beeScore;
    
    // Show name input if score is high enough
    var currentLeaderboard = getLeaderboard();
    if (currentLeaderboard.length < 5 || beeScore > currentLeaderboard[currentLeaderboard.length - 1].score) {
        nameInputContainer.classList.remove("hidden");
    }
    
    // Display final leaderboard
    displayLeaderboard("finalLeaderboardList", true);
    
    // Hide pause button and in-game leaderboard
    pauseButton.classList.add("hidden");
    leaderboard.classList.add("hidden");
}

// Menghentikan permainan
function endGame() {
    clearInterval(gameInterval);
    drawGameOver();
}

// Memeriksa kondisi kemenangan
function checkWin() {
    if (bees.length === 0 && beeLevel === 4 && !beeBulletVisible) {
        clearInterval(gameInterval);
        drawGameWin();
    }
}

// Memeriksa tabrakan antara lebah dan pistol
function checkBeeCollision() {
    for (var i = 0; i < bees.length; i++) {
        var bee = bees[i];
        if (
            bee.x < pistol.x + pistol.size &&
            bee.x + bee.size > pistol.x &&
            bee.y + bee.size > pistol.y &&
            bee.y < pistol.y + pistol.size
        ) {
            endGame();
            break;
        }
    }
}

// Menggambar objek di layar
function draw() {
    drawBackground();
    drawBees();
    drawPistol();
    drawBullet();
    drawBeeBullet();
    drawScore();
    drawParticles();
}

// Mengupdate posisi objek
function update() {
    if (isPaused) return;
    
    updateBeePosition();
    checkCollision();
    updateLevel();
    updateBeeBulletPosition();
    updateBulletPosition();
    checkWin();
    autoShoot();
    movePistol();
    checkBeeCollision();
}

// Game loop that continues even when paused (for particles)
function gameLoop() {
    // Always update particles (even when paused, for smooth animations)
    updateParticles();
    
    // Update game logic only when not paused and not game over
    if (!isPaused && !isGameOver) {
        update();
    }
    
    // Always draw
    draw();
}

// Memulai permainan
function startGame() {
    document.getElementById("startButton").classList.add("hidden");
    document.getElementById("tryAgainButton").classList.add("hidden");
    document.getElementById("gameGuide").classList.add("hidden");
    
    // Show pause button and leaderboard
    document.getElementById("pauseButton").classList.remove("hidden");
    document.getElementById("leaderboard").classList.remove("hidden");
    displayLeaderboard("leaderboardList");
    
    var backgroundSound = document.getElementById("backgroundSound");
    backgroundSound.currentTime = 0;
    backgroundSound.play();
    createBees();
    
    // Use requestAnimationFrame for smoother animation
    isGameOver = false;
    isPaused = false;
    
    function animate() {
        if (!isGameOver) {
            gameLoop();
            requestAnimationFrame(animate);
        }
    }
    animate();
}

// Mencoba lagi
function tryAgain() {
    location.reload();
}

// Mengatur ulang posisi pistol saat jendela diubah ukurannya
window.addEventListener("resize", function () {
    pistol.x = canvas.width / 2 - pistol.size / 2;
});

// Memulai permainan saat tombol Start diklik
document.getElementById("startButton").addEventListener("click", function() {
    // Check if first visit
    if (localStorage.getItem("beeShooterFirstVisit") === null) {
        document.getElementById("gameGuide").classList.remove("hidden");
        document.getElementById("startButton").classList.add("hidden");
        localStorage.setItem("beeShooterFirstVisit", "false");
    } else {
        startGame();
    }
});

// Start game from guide
document.getElementById("startGuideButton").addEventListener("click", startGame);

// Mencoba lagi saat tombol Try Again diklik
document.getElementById("tryAgainButton").addEventListener("click", tryAgain);

// Pause button
document.getElementById("pauseButton").addEventListener("click", togglePause);

// Resume button
document.getElementById("resumeButton").addEventListener("click", togglePause);

// Restart button
document.getElementById("restartButton").addEventListener("click", tryAgain);

// Save score button
document.getElementById("saveScoreButton").addEventListener("click", function() {
    var playerNameInput = document.getElementById("playerName");
    var name = playerNameInput.value.trim() || "Player";
    
    addScoreToLeaderboard(name, beeScore);
    displayLeaderboard("finalLeaderboardList", true);
    
    // Hide name input
    document.getElementById("nameInputContainer").classList.add("hidden");
});

// Play again button
document.getElementById("playAgainButton").addEventListener("click", tryAgain);

// Also allow Enter key to save score
document.getElementById("playerName").addEventListener("keypress", function(e) {
    if (e.key === "Enter") {
        document.getElementById("saveScoreButton").click();
    }
});

// Menggambar pesan awal
context.fillStyle = "black";
context.font = "40px Arial";
context.fillText("Bee Shooter", canvas.width / 2 - 120, canvas.height / 2 - 40);

// Check if first visit
if (localStorage.getItem("beeShooterFirstVisit") === null) {
    // First visit - show start button which will show guide
    document.getElementById("startButton").classList.remove("hidden");
} else {
    // Not first visit - just show start button
    document.getElementById("startButton").classList.remove("hidden");
}
