# 🚀 Sudhanshu Baberwal – Portfolio Website

Welcome to my personal portfolio website!  
This project showcases my skills, projects, and journey as a **Frontend Developer & B.Tech Student**.

---

## 🌐 Live Demo  
🔗 https://portfolio-wheat-gamma-90.vercel.app/ 
<!-- Replace with your deployed link -->

---

## ✨ Features

- 🎨 Clean & modern UI design  
- 📱 Fully responsive (mobile, tablet, desktop)  
- ⚡ Smooth animations and transitions  
- 🧑‍💻 About Me section  
- 🛠️ Skills showcase  
- 📂 Projects with GitHub links  
- 📬 Contact & social links  

---

## 🛠️ Tech Stack

### 👨‍💻 Frontend
- HTML5  
- CSS3  
- JavaScript  

### ⚛️ Framework / Tools
- React.js    
- Vite  

---

## 📂 Project Structure

```bash
Portfolio/
│── public/
│── src/
│── index.html
│── package.json
│── vite.config.js
```

---

## 🧑‍💻 About Me

Hi, I'm **Sudhanshu Baberwal** 👋  

- 🎓 B.Tech Student  
- 💻 Full Stack Web Developer  
- 📚 Knowledge of Data Structures & Algorithms (C++)  
- 🚀 Passionate about building modern web applications  

---

## 📸 Screenshots

<!-- Add screenshots like this -->
<!-- ![Home Page](./assets/home.png) -->

---

## ⚙️ Installation & Setup

1. Clone the repository  
```bash
git clone https://github.com/SudhanshuBaberwal/Portfolio.git
```

2. Navigate to project folder  
```bash
cd Portfolio
```

3. Install dependencies  
```bash
npm install
```

4. Run the project  
```bash
npm run dev
```

---

## 📬 Contact

- 📧 Email: baberwalsudhanshu34@gmail.com  
- 💼 LinkedIn: https://www.linkedin.com/in/sudhanshu-baberwal/ 
- 🐙 GitHub: https://github.com/SudhanshuBaberwal  

---

## 🌟 Future Improvements

- 🌙 Dark/Light mode toggle  
- 🧠 AI-based features  
- 📊 Blog / Articles section  

---

## ⭐ Show Your Support

If you like this project, give it a ⭐ on GitHub!

---

## 📜 License

This project is open-source and available under the **MIT License**.


---

## Contact form email

The contact form (`POST /api/contact`) supports two mail providers via `MAIL_PROVIDER`:

- **`gmail`** (default): uses Nodemailer over Gmail SMTP (`smtp.gmail.com:465`).
  - `GMAIL_USER`: your Gmail address.
  - `GMAIL_APP_PASSWORD`: a 16-character Gmail App Password (enable 2-Step Verification on your Google account, create an App Password at `https://myaccount.google.com/apppasswords`, and remove all spaces).
  - Gmail free accounts have a **500 emails per day** sending limit.
- **`resend`**: uses the Resend HTTPS API (`https://api.resend.com/emails`).
  - `RESEND_API_KEY`: your Resend API key.
  - With Resend's free plan, `CONTACT_TO` must be the same email address you signed up to Resend with.
- **Shared variables**:
  - `CONTACT_TO`: destination email address (defaults to `GMAIL_USER` when using `gmail`).
  - `ALLOWED_ORIGIN`: allowed frontend origin in production (e.g. `https://animatedportfolio-new.vercel.app`).

Set `MAIL_PROVIDER`, `CONTACT_TO`, `ALLOWED_ORIGIN`, and either `GMAIL_USER` + `GMAIL_APP_PASSWORD` or `RESEND_API_KEY` in Vercel Project Settings → Environment Variables.
