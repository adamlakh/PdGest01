document.addEventListener("DOMContentLoaded", async function () {
    //sidebar toggle logic with the active menue
    let currentPath = window.location.pathname;
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        if (item.getAttribute('href') === currentPath) {
            item.classList.add('is-active');
        }
    });

    let menuToggle = document.querySelector('.menu-toggle');
    let sidebar = document.querySelector('.sidebar');
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            menuToggle.classList.toggle('is-active');
            sidebar.classList.toggle('is-active');
        });
    }

    //authentification checks
    const loginbtn = document.getElementById("profile-btn");
    const logoutbtn = document.getElementById("logout-btn");

        const response = await fetch("/auth-status", {credentials: "include" });
        const data = await response.json();

        if (data.auth) {
            loginbtn.style.display = "none";
            logoutbtn.style.display = "block";
        } else {
            loginbtn.style.display = "block";
            logoutbtn.style.display = "none";
        }

    const login = document.getElementById("login-modal");
    const register = document.getElementById("Register-modal");
    const closebtn = document.querySelectorAll(".close");

    if (loginbtn) {
        loginbtn.addEventListener("click", function (event) {
            event.preventDefault();
            login.style.display = "block";
        });
    }

    document.querySelectorAll(".link a").forEach(link => {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            if (link.closest("#login-modal")) {
                login.style.display = "none";
                register.style.display = "block";
            } else {
                register.style.display = "none";
                login.style.display = "block";
            }
        });
    });

    closebtn.forEach(button => {
        button.addEventListener("click", function () {
            login.style.display = "none";
            register.style.display = "none";
        });
    });

    window.addEventListener("click", function (event) {
        if (event.target === login) {
            login.style.display = "none"
        };
        if (event.target === register){
            register.style.display = "none"
        };
    });
    //register form logic
    document.getElementById('register-form').addEventListener('submit', async (event) => {
        event.preventDefault();

        const data = {
            username: document.getElementById('username').value,
            password: document.getElementById('password').value,
            firstname: document.getElementById('firstname').value,
            lastname: document.getElementById('lastname').value,
            email: document.getElementById('email').value,
            isadmin: false
        };
        const response = await fetch('/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json' },
            body: JSON.stringify(data),
            credentials: 'include'
        });

        if (response.ok) {
            location.reload();
        }
    });

    //login form logic
    document.getElementById('login-form').addEventListener('submit', async (event) => {
        event.preventDefault();

        const data = {
            username: document.getElementById('login-username').value.trim(),
            password: document.getElementById('login-password').value.trim()
        };
            const response = await fetch('/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
                credentials: 'include'
            });

            if (response.ok) {
                location.reload();
            } else{
                alert("Username or password is incorrect");
            }
    });

    //logout logic
    document.getElementById('logout-btn').addEventListener('click', async () => {
        const response = await fetch('/logout', {
            method: 'POST',
            credentials: 'include'
        });

        if (response.ok) {
            location.reload();
        } else {
            console.error("failed logout");
        }
    });
});
