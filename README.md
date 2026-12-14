# 🧠 MathRL Agent – AI/ML Mathematics Tutor with Reinforcement Learning

> An interactive, gamified learning platform powered by Reinforcement Learning that teaches core AI & Machine Learning Mathematics (Linear Algebra, Multivariable Calculus, Probability & Statistics, and MDPs) with real-time dynamic visualizations.

---

## 🌟 Key Features

- 🤖 **Adaptive RL Tutoring Agent**: Incorporates a Q-learning agent with an ε-greedy policy that adapts curriculum difficulty dynamically based on student mastery and quiz performance — with a **live Q-table heatmap** you can watch update after every quiz.
- 📐 **Interactive Visualizations** — every lesson has its own hands-on visual, plus a Visual Learning Lab:
  - **Vector Spaces & Matrix Transformations** (animated vector addition, clickable matrix multiplication)
  - **Eigen Vectors** — rotate a vector through a matrix and spot the directions that never rotate (incl. a rotation matrix with no real eigenvectors)
  - **Dot Product & Cosine Similarity** — drag the angle, watch the projection and sign flip at 90°
  - **Derivatives** — a live tangent line whose slope *is* f′(x), with play/pause animation
  - **Gradient Descent & 2D Loss Landscapes** — contour bands + a real descent path; crank η and overshoot
  - **Backpropagation** — forward/backward passes with the chain-rule terms lighting up in sequence
  - **Probability Distributions & Bayesian Inference** (live sampling histogram, Gaussian fit via MLE, Bayes theorem visualizer)
  - **Expected Value & Law of Large Numbers** — simulate trials and watch the running average converge to E[X]
  - **Markov Decision Process (MDP) Graph** (States, transitions, and reward feedback)
- 📊 **Analytics Dashboard**: XP journey line chart, per-topic mastery bars, and a course-completion ring.
- 📝 **KaTeX Math Notation**: Clear, beautiful mathematical expressions rendered seamlessly.
- 🏆 **Gamified Learning**: Earn XP, keep a **daily streak** 🔥, celebrate with **confetti** 🎉 on high scores and rank-ups, and test understanding with interactive quizzes — ranks: Novice → Apprentice → Scholar → Expert → Master → Grandmaster.
- 🚀 **Continue Learning**: the dashboard surfaces the RL-recommended next lesson in one click.
- 💬 **Interactive AI Math Tutor Chat**: Built-in conversational guidance — collapsible panel that becomes an overlay on smaller screens.

---

## 🛠️ Tech Stack

- **Frontend**: [React 19](https://react.dev/), [Vite](https://vitejs.dev/)
- **Visuals & Graphics**: HTML5 Canvas animations, [Chart.js](https://www.chartjs.org/) (via [react-chartjs-2](https://github.com/reactchartjs/react-chartjs-2))
- **Math Rendering**: [KaTeX](https://katex.org/)
- **Effects**: [canvas-confetti](https://www.npmjs.com/package/canvas-confetti)
- **Testing**: [jsdom](https://github.com/jsdom/jsdom) headless integration smoke test (`npm test`)
- **Styling**: Modern dark mode with Glassmorphism and CSS variables

---

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone https://github.com/<your-username>/math-rl-agent.git
cd math-rl-agent
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run development server
```bash
npm run dev
```

Visit `http://localhost:5173` in your browser.

### 4. Run the smoke test
```bash
npm test
```
Renders the full app headlessly (jsdom), walks through a lesson + quiz, mounts every visualizer and chart, and fails on any runtime error.

### 5. Build for production
```bash
npm run build
```

---

## 📂 Project Structure

```text
├── public/                 # Static assets
├── src/
│   ├── components/
│   │   ├── Components.jsx  # UI components (cards, XP bar, quizzes, chat, progress ring)
│   │   ├── Visuals.jsx     # Core canvas visualizers + KaTeX formula renderer
│   │   ├── LessonVisuals.jsx # Lesson-specific visualizers (eigen, derivative, MLE, loss landscape, …)
│   │   └── Charts.jsx      # Chart.js analytics (XP journey, mastery, Q-table heatmap)
│   ├── data/
│   │   ├── curriculum.js   # Topics, lessons, formulas, and quiz questions
│   │   └── rlAgent.js      # Q-learning adaptive agent implementation
│   ├── App.jsx             # Main dashboard, navigation, and state
│   ├── index.css           # Global design system & theme tokens
│   └── main.jsx            # Application entry point
├── tests/
│   └── smoke.mjs           # Headless integration smoke test (npm test)
├── package.json
└── vite.config.js
```

---

## 🤝 Contributing & License

Contributions are welcome! Feel free to open issues or submit pull requests.
Released under the [MIT License](LICENSE).
