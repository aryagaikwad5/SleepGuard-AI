const video = document.getElementById("video");

const statusElement = document.getElementById("status");

const focusScoreElement = document.getElementById("focusScore");

const progressBar =
document.getElementById("progressBar");

const sleepCountElement =
document.getElementById("sleepCount");

const focusPercentageElement =
document.getElementById("focusPercentage");

const sessionHistory =
document.getElementById("sessionHistory");


const timerElement =
document.getElementById("timer");

let seconds = 0;
let timerInterval;

let focusScore = 100;
let sleepCount = 0;
let focusedSeconds = 0;
let totalSeconds = 0;

let eyesClosedStart = null;

const alarm = new Audio("alarm.wav");

let alarmPlaying = false;

const LEFT_TOP = 159;
const LEFT_BOTTOM = 145;

const RIGHT_TOP = 386;
const RIGHT_BOTTOM = 374;

let faceMesh;

async function startMonitoring() {

    seconds = 0;
    focusedSeconds = 0;
    totalSeconds = 0;
    sleepCount = 0;

    sleepCountElement.innerText = "0";
    timerElement.innerText = "00:00:00";

    const stream = await navigator.mediaDevices.getUserMedia({
        video: true
    });

    video.srcObject = stream;

    if (!timerInterval) {
        timerInterval = setInterval(updateTimer, 1000);
    }

    initializeFaceMesh();
}

function stopMonitoring() {

    const stream = video.srcObject;

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    clearInterval(timerInterval);
    timerInterval = null;

    saveSession();

    statusElement.innerText = "Stopped";
}

document.getElementById("startBtn")
.addEventListener("click", startMonitoring);

document.getElementById("stopBtn")
.addEventListener("click", stopMonitoring);

function initializeFaceMesh() {

    faceMesh = new FaceMesh({
        locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
        }
    });

    faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });

    faceMesh.onResults(onResults);

    const camera = new Camera(video, {
        onFrame: async () => {
            await faceMesh.send({ image: video });
        },
        width: 640,
        height: 480
    });

    camera.start();
}

function updateTimer(){

    seconds++;
    totalSeconds++;

    if(statusElement.innerText.includes("FOCUSED")){
        focusedSeconds++;
    }

    let hrs = String(Math.floor(seconds/3600)).padStart(2,"0");
    let mins = String(Math.floor((seconds%3600)/60)).padStart(2,"0");
    let secs = String(seconds%60).padStart(2,"0");

    timerElement.innerText =
    `${hrs}:${mins}:${secs}`;

    const focusPercentage =
    totalSeconds > 0
    ? Math.round((focusedSeconds / totalSeconds) * 100)
    : 100;

    focusPercentageElement.innerText =
    focusPercentage + "%";
}

function onResults(results) {

    if (!results.multiFaceLandmarks ||
        results.multiFaceLandmarks.length === 0) {

        statusElement.innerText = "No Face";
        return;
    }

    const landmarks =
        results.multiFaceLandmarks[0];

    const leftEyeOpen =
        Math.abs(
            landmarks[LEFT_TOP].y -
            landmarks[LEFT_BOTTOM].y
        );

    const rightEyeOpen =
        Math.abs(
            landmarks[RIGHT_TOP].y -
            landmarks[RIGHT_BOTTOM].y
        );

    const eyeRatio =
        (leftEyeOpen + rightEyeOpen) / 2;

        console.log("Eye Ratio:", eyeRatio);

    
        if (eyeRatio < 0.010) {

            if (!eyesClosedStart) {
                eyesClosedStart = Date.now();
            }

            const closedTime =
                (Date.now() - eyesClosedStart) / 1000;

            // Normal Blink
            if (closedTime < 1) {

                statusElement.innerText =
                "😊 FOCUSED";

            }

            // Drowsy
            else if (closedTime < 3) {

                statusElement.innerText =
                "😪 DROWSY";

                focusScore -= 0.2;
            }

            // Sleep Alert
            else {

                statusElement.innerText =
                "😴 SLEEP ALERT";

                focusScore -= 1;

                if (!alarmPlaying) {

                    alarm.loop = true;
                    alarm.play();
                    alarmPlaying = true;

                    sleepCount++;
                    sleepCountElement.innerText = sleepCount;
                }
            }

        } else {

            eyesClosedStart = null;

            statusElement.innerText =
            "😊 FOCUSED";

            focusScore += 0.2;

            if (alarmPlaying) {

                alarm.pause();
                alarm.currentTime = 0;
                alarmPlaying = false;
            }
        }
        
    focusScore =
        Math.max(0, Math.min(100, focusScore));

    const score =
    Math.round(focusScore);

    focusScoreElement.innerText =
    score + "%";

    progressBar.style.width =
    score + "%";

    if(score > 70){

        progressBar.style.background =
        "#22c55e";

    }
    else if(score > 40){

        progressBar.style.background =
        "#f59e0b";

    }
    else{

        progressBar.style.background =
        "#ef4444";

    }
}


function saveSession(){

    const focusPercentage =
    totalSeconds > 0
    ? Math.round((focusedSeconds / totalSeconds) * 100)
    : 100;

    const sessionData = {
        date: new Date().toLocaleString(),
        duration: timerElement.innerText,
        focus: focusPercentage,
        sleepAlerts: sleepCount
    };

    let sessions =
    JSON.parse(localStorage.getItem("sleepAlarmSessions"))
    || [];

    sessions.unshift(sessionData);

    if (sessions.length > 10) {
        sessions = sessions.slice(0, 10);
    }

    localStorage.setItem(
        "sleepAlarmSessions",
        JSON.stringify(sessions)
    );

    loadSessions();
}




    

function loadSessions(){

    const sessions =
    JSON.parse(localStorage.getItem("sleepAlarmSessions"))
    || [];

    sessionHistory.innerHTML = "";

    sessions.slice(0,5).forEach((session,index)=>{

        sessionHistory.innerHTML += `
            <div class="session-card">
                <strong>Session ${index+1}</strong><br>
                Date: ${session.date}<br>
                Time: ${session.duration}<br>
                Focus: ${session.focus}%<br>
                Sleep Alerts: ${session.sleepAlerts}
            </div>
        `;
    });
}

loadSessions();

document
.getElementById("clearHistoryBtn")
.addEventListener("click", () => {

    localStorage.removeItem(
        "sleepAlarmSessions"
    );

    loadSessions();
});