# 🧠 NEUROVERSE

**Brain Lab: an interactive journey into the human brain.**

Explore a 3D brain, fire a neuron, watch spiking circuits come alive, and play with the models scientists use to explain learning and memory. Every simulation runs live in your browser, with no sign-up and no install, and it works offline.

[Sections](#-sections) · [Features](#-features) · [Run it](#-run-it-locally) · [Deploy](#-deploy-for-free) · [Structure](#-project-structure)

---

## 🧭 Sections

### 🧠 Brain
An interactive 3D brain with **21 regions**: the four lobes, cerebellum, brainstem, key cortical areas (prefrontal, motor, somatosensory, Broca's, Wernicke's, auditory, visual and more) and deep structures (hippocampus, amygdala, thalamus, hypothalamus, basal ganglia, corpus callosum).
- Lateral, medial, top, front and back views; left, right or both hemispheres
- Explode view, labels, deep structures and auto-rotate
- Region details with a live Wikipedia summary and the latest research papers
- **Brain in action:** see which regions light up when you see, hear, speak, move a hand, remember or feel fear

### ⚡ Neuron
Fire a neuron and follow the signal step by step: dendrites, soma, axon hillock, the action potential jumping along the myelin, neurotransmitter release at the synapse, and the next neuron firing.

### 🔗 Circuits
- **Spiking network:** leaky integrate-and-fire neurons, excitatory and inhibitory, with adjustable size, excitatory share, connectivity, input current and noise. Live raster plot and firing rates.
- **Hodgkin–Huxley neuron:** the classic 1952 model with injected current, pulses and the m, h, n gating variables.

### 💾 Memory Lab
- **Hebbian learning:** classical conditioning; pair the bell with food and watch the synapse grow.
- **Hopfield associative memory:** draw patterns, store them, corrupt one and let the network recall it.
- **Forgetting curve and spaced repetition:** plan review days on the Ebbinghaus curve, with reminders saved on your device.
- **Digit span:** test your working memory.

### 🤖 Models
- **Perceptron:** add points and watch a single model neuron learn to separate them.
- **Dopamine and reward prediction error:** a temporal-difference model that reproduces how dopamine neurons respond to cues, rewards and missing rewards.

### 📖 Learn
Brain facts and a glossary of key terms, with live summaries.

---

## ✨ Features

- **Real-time simulations** computed on your device
- **Live content:** region and glossary summaries from Wikipedia and the newest papers from Europe PMC, cached for offline use
- **Installable and offline-ready (PWA)**
- **Touch and mouse friendly**, on phones, tablets and desktops
- **Private:** no accounts, no tracking, no cookies. Scores and reminders stay in local storage on your device.

---

## 🚀 Run it locally

No build step and nothing to install.

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Serving over HTTP is recommended so the 3D view, live content and offline mode work properly.

---

## 🌐 Deploy for free

The app is fully static, so any static host works.

**GitHub Pages**
1. Create a public repository and upload all files in this folder.
2. Go to **Settings → Pages**, choose *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo-name>/`.

**Netlify or Cloudflare Pages:** drag and drop the folder, no settings needed.

---

## 🗂 Project structure

```
index.html            layout and all views
app.css               styles and responsive layout
app.js                navigation, region details, live content, Learn
data.js               brain regions, activity tasks, facts, glossary
brain3d.js            procedural 3D brain
sims.js               neuron, spiking network, Hodgkin–Huxley
labs.js               Memory Lab and computational models
three.module.min.js   three.js (bundled locally)
OrbitControls.js      camera controls for three.js
manifest.json         app manifest
sw.js                 service worker for offline use
```

**Tech stack:** HTML, CSS and vanilla JavaScript · three.js for 3D · Canvas 2D for simulations · Service Worker · localStorage.

---

## 📚 Science and credits

Models after Hodgkin & Huxley (1952), Hopfield (1982), Rosenblatt (1958), Ebbinghaus (1885), Schultz (1997) and Sutton & Barto's temporal-difference learning.

- 3D rendering: [three.js](https://threejs.org) (MIT licence)
- Summaries: [Wikipedia](https://www.wikipedia.org) (CC BY-SA)
- Papers: [Europe PMC](https://europepmc.org)

---

## ⚠️ Note

The 3D brain is a simplified, illustrative model built from mathematics. It is not anatomically exact, and region borders are approximate. Nothing here is medical advice.
