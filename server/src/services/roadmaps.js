// Curated, standard fresher learning paths for the 10 career roles.
// This is plain editorial curriculum data - no AI generation, no invented
// claims. Durations are estimates for steady part-time/full-time study and
// are always labelled as estimates in the API/UI.

const { CAREER_ROLES } = require('../models/User');

const LEVELS = ['student', 'fresher'];

const LEVEL_GUIDANCE = {
  student:
    'You are still studying: fit this around classes, aim first for internships, and use college projects to practise each phase.',
  fresher:
    'You have graduated: treat this like a job, build the mini projects properly, and start applying from the marked phase instead of waiting to finish everything.',
};

// Small constructors keep the curriculum readable and consistent.
const t = (id, title, whatToLearn, skills = []) => ({ id, title, whatToLearn, skills });
const p = (title, durationWeeks, topics, miniProject, milestone) => ({
  title, durationWeeks, topics, miniProject, milestone,
});
const r = (role, summary, applyFromPhase, whenToStartApplying, targetJobTypes, interviewPrepFocus, phases) => ({
  role, summary, applyFromPhase, whenToStartApplying, targetJobTypes, interviewPrepFocus, phases,
});

const ROADMAPS = [
  r(
    'Frontend Developer',
    'Build the part of a website people see and use: pages, layouts and interactive interfaces.',
    5,
    'Start applying for internships once you can build a responsive React app that talks to an API (Phase 5). Do not wait until every topic is finished - keep learning while you apply.',
    ['Frontend Developer Intern', 'Junior Frontend Developer', 'UI Developer', 'Web Developer'],
    ['HTML semantics and CSS layout (Flexbox, Grid, responsive design)', 'JavaScript core: closures, promises, array methods, event loop basics', 'React hooks and component design', 'Building a small UI live in the interview'],
    [
      p('Web foundations: HTML and CSS', 3, [
        t('fe-html', 'HTML structure and semantics', 'Tags, forms, tables, semantic elements (header, main, section) and basic accessibility such as labels and alt text.', ['HTML', 'HTML5']),
        t('fe-css', 'CSS styling and layout', 'Selectors, box model, Flexbox and Grid, positioning, and units like rem, % and vh.', ['CSS', 'CSS3']),
        t('fe-responsive', 'Responsive design', 'Media queries and mobile-first design so a page works on phone, tablet and desktop.', ['Responsive Design', 'CSS']),
        t('fe-git', 'Git and GitHub basics', 'init, add, commit, push, branches and pull requests; put every practice page on GitHub.', ['Git', 'GitHub']),
      ], 'Rebuild the home page of a site you use daily (only the layout) and make it responsive.', 'You can turn a simple design into a responsive page without copying code.'),
      p('JavaScript core', 4, [
        t('fe-js-basics', 'JavaScript basics', 'Variables, data types, conditions, loops, functions, arrays and objects.', ['JavaScript']),
        t('fe-js-advanced', 'Modern JavaScript (ES6+)', 'Arrow functions, destructuring, spread, modules, classes, closures and scope.', ['JavaScript', 'ES6']),
        t('fe-js-async', 'Asynchronous JavaScript', 'Callbacks, promises, async/await, fetch, and handling errors and loading states.', ['JavaScript', 'REST API']),
        t('fe-js-practice', 'Problem solving in JavaScript', 'Array/string problems, map/filter/reduce, and debugging with console and browser DevTools.', ['JavaScript', 'Problem Solving']),
      ], 'A weather or movie-search app that fetches real data from a public API and shows loading and error states.', 'You can write JavaScript logic on your own and explain how async code runs.'),
      p('JavaScript in the browser', 3, [
        t('fe-dom', 'DOM manipulation and events', 'Selecting elements, creating/updating UI, event listeners, forms and validation.', ['JavaScript', 'DOM']),
        t('fe-storage', 'Browser storage and APIs', 'localStorage, cookies basics, and reading API documentation to integrate an endpoint.', ['JavaScript', 'REST API']),
        t('fe-css-framework', 'A CSS framework or utility CSS', 'Bootstrap or Tailwind CSS: use it to build faster, but keep your plain CSS skills sharp.', ['Tailwind CSS', 'Bootstrap', 'CSS']),
        t('fe-devtools', 'Browser DevTools', 'Inspect elements, debug JavaScript, and check network requests and console errors.', ['Chrome DevTools']),
      ], 'A to-do or expense app with add/edit/delete, filters and localStorage persistence.', 'You can build a complete interactive page with plain JavaScript.'),
      p('React fundamentals', 4, [
        t('fe-react-basics', 'React components, props and state', 'JSX, components, props, useState, lists and keys, conditional rendering and forms.', ['React', 'React.js', 'JavaScript']),
        t('fe-react-hooks', 'Hooks and effects', 'useEffect, useRef, useMemo/useCallback basics, and custom hooks for reusable logic.', ['React', 'React Hooks']),
        t('fe-react-routing', 'Routing and data fetching', 'React Router, fetching API data in components, and showing loading/error/empty states.', ['React', 'React Router', 'REST API']),
        t('fe-react-forms', 'Forms and validation', 'Controlled inputs, validation messages and submitting data to an API.', ['React', 'JavaScript']),
      ], 'A multi-page React app (for example a job or product listing) with search, filters and a details page.', 'You can build a small React app from scratch and explain state vs props.'),
      p('Job-ready frontend skills', 3, [
        t('fe-typescript', 'TypeScript basics', 'Types for props and API data, interfaces, and why teams use TypeScript with React.', ['TypeScript', 'React']),
        t('fe-state', 'State management', 'Context API first, then Redux Toolkit basics for larger apps.', ['Redux', 'React', 'Context API']),
        t('fe-testing-a11y', 'Testing, accessibility and performance', 'Basic component tests, keyboard/screen-reader basics, image optimisation and lazy loading.', ['Testing', 'Accessibility']),
        t('fe-deploy', 'Build and deploy', 'Vite build, environment variables, and deploying free on Netlify or Vercel with a live link.', ['Vite', 'Netlify', 'Vercel', 'Deployment']),
      ], 'Polish one project end to end: deployed live, README with screenshots, and clean Git history.', 'You have one deployed project you can demo and explain in an interview.'),
      p('Portfolio and interview preparation', 2, [
        t('fe-portfolio', 'Portfolio and resume', 'A simple portfolio linking 2-3 projects with live links, GitHub links and what you built in each.', ['Portfolio', 'GitHub']),
        t('fe-interview-js', 'JavaScript interview questions', 'Closures, hoisting, this, promises, event loop and common coding questions.', ['JavaScript', 'Interview Preparation']),
        t('fe-interview-react', 'React interview questions', 'Hooks rules, re-renders, keys, lifting state up and controlled vs uncontrolled inputs.', ['React', 'Interview Preparation']),
        t('fe-apply', 'Applying with a routine', 'Apply daily to internships and junior roles, track applications, and tailor the resume per role.', ['Job Search']),
      ], 'A one-page portfolio site plus a resume that links to your live projects.', 'You are applying regularly and can answer core frontend questions.'),
    ],
  ),

  r(
    'Backend Developer',
    'Build the server side: APIs, databases, login systems and the logic behind an app.',
    5,
    'Start applying once you have one deployed API project with login and a database (Phase 5). Internships can start a phase earlier if the posting only asks for the basics.',
    ['Backend Developer Intern', 'Junior Backend Developer', 'Software Developer (Backend)', 'API Developer'],
    ['REST API design and HTTP status codes', 'SQL queries, joins and database design', 'Authentication with sessions/JWT and password hashing', 'Your chosen framework (Spring Boot, Django or Express) in depth'],
    [
      p('Programming and how the web works', 3, [
        t('be-language', 'One programming language, properly', 'Pick one backend language - Java, Python or JavaScript (Node.js) - and learn variables, functions, OOP basics and error handling in it.', ['Java', 'Python', 'JavaScript', 'Node.js']),
        t('be-internet', 'How the internet and HTTP work', 'DNS, HTTP methods, status codes, headers, request/response cycle and JSON.', ['HTTP', 'REST API']),
        t('be-git', 'Git and GitHub', 'Commits, branches, pull requests and a clean README for every project.', ['Git', 'GitHub']),
        t('be-dsa-basics', 'Basic data structures', 'Arrays, strings, hash maps, stacks and queues - enough for coding rounds.', ['Data Structures', 'Algorithms']),
      ], 'A command-line app in your chosen language, for example a contact book that saves to a file.', 'You are comfortable writing and debugging code in one language.'),
      p('Databases and SQL', 3, [
        t('be-sql', 'SQL fundamentals', 'SELECT, WHERE, JOIN, GROUP BY, subqueries and aggregate functions in MySQL or PostgreSQL.', ['SQL', 'MySQL', 'PostgreSQL']),
        t('be-db-design', 'Database design', 'Tables, primary/foreign keys, relationships and normalisation basics.', ['Database Design', 'SQL']),
        t('be-index-transactions', 'Indexes and transactions', 'Why indexes speed up reads, and ACID/transactions in simple terms.', ['SQL', 'Database']),
        t('be-nosql', 'NoSQL basics', 'What MongoDB is, documents vs tables, and when teams choose each.', ['MongoDB', 'NoSQL']),
      ], 'Design and query a small database, for example for a library or e-commerce orders system.', 'You can design tables for a feature and write join queries without help.'),
      p('Building APIs', 4, [
        t('be-rest', 'REST API design', 'Resources, routes, CRUD endpoints, status codes and consistent error responses.', ['REST API', 'API Development']),
        t('be-framework', 'One backend framework', 'Spring Boot (Java), Django/FastAPI (Python) or Express (Node.js): routing, controllers and connecting a database with an ORM.', ['Spring Boot', 'Django', 'FastAPI', 'Express', 'Node.js']),
        t('be-validation', 'Validation and error handling', 'Validating request data, handling errors centrally and logging usefully.', ['REST API']),
        t('be-api-testing', 'Testing APIs with Postman', 'Sending requests, checking responses, and writing a few automated API tests.', ['Postman', 'API Testing']),
      ], 'A CRUD API for a real use case (notes, tasks or products) with a database and Postman collection.', 'You can build and test a complete CRUD API on your own.'),
      p('Authentication and real-world backend features', 4, [
        t('be-auth', 'Authentication and authorisation', 'Password hashing, login with JWT or sessions, protected routes and role-based access.', ['Authentication', 'JWT', 'Spring Security']),
        t('be-pagination-search', 'Pagination, search and filtering', 'List endpoints that scale: page/limit, sorting, search and filters.', ['REST API', 'SQL']),
        t('be-files-email', 'File uploads and email', 'Uploading files safely and sending email (for example OTP or password reset) via an email service.', ['File Upload', 'Email']),
        t('be-unit-tests', 'Unit and integration tests', 'Testing services and endpoints with your framework testing tools.', ['Unit Testing', 'Testing']),
      ], 'Add login, roles and search/pagination to your API project.', 'Your API handles users securely, not just data.'),
      p('Deployment and backend depth', 3, [
        t('be-deploy', 'Deploy your backend', 'Environment variables, deploying on a free host, connecting a hosted database, and health checks.', ['Deployment', 'Render', 'Docker']),
        t('be-docker', 'Docker basics', 'Images, containers and a Dockerfile for your app.', ['Docker']),
        t('be-caching-queues', 'Caching and background jobs (basics)', 'What Redis caching and job queues are for, at a concept level.', ['Redis', 'Caching']),
        t('be-system-design', 'System design basics', 'Load balancers, scaling reads/writes, and designing a URL shortener or chat at a high level.', ['System Design']),
      ], 'Deploy your API with a live URL and document the endpoints in the README.', 'You have a live backend project you can demo end to end.'),
      p('Interview preparation and applying', 2, [
        t('be-interview-core', 'Core subject revision', 'OOP, DBMS, operating systems and computer networks basics asked in fresher interviews.', ['OOP', 'DBMS', 'Operating Systems', 'Computer Networks']),
        t('be-interview-coding', 'Coding practice', 'Arrays, strings and hash-map problems under time pressure.', ['Data Structures', 'Algorithms']),
        t('be-project-story', 'Explain your project well', 'Architecture, database schema, one hard bug and how you fixed it.', ['Interview Preparation']),
        t('be-apply', 'Applying with a routine', 'Daily applications to backend internships and junior roles, with tracking.', ['Job Search']),
      ], 'A project README with architecture diagram (even a simple one) and API list.', 'You are applying regularly and can explain your backend project clearly.'),
    ],
  ),

  r(
    'Full Stack Developer',
    'Build complete web apps: frontend, backend, database and deployment.',
    5,
    'Start applying once one full app is live with login, database and a decent UI (Phase 5). Apply for internships earlier if you already have the frontend or backend half strong.',
    ['Full Stack Developer Intern', 'Junior Full Stack Developer', 'Web Developer', 'MERN / Java Full Stack Developer'],
    ['JavaScript and React fundamentals', 'REST APIs, authentication and database design', 'How your full project works end to end', 'SQL queries and basic DSA'],
    [
      p('Web and JavaScript foundations', 4, [
        t('fs-html-css', 'HTML, CSS and responsive design', 'Semantic HTML, Flexbox/Grid, media queries and mobile-first pages.', ['HTML', 'CSS', 'Responsive Design']),
        t('fs-javascript', 'JavaScript core', 'Functions, arrays/objects, ES6+, promises and async/await, fetch and DOM basics.', ['JavaScript']),
        t('fs-git', 'Git and GitHub', 'Commits, branches, pull requests; keep every project on GitHub.', ['Git', 'GitHub']),
        t('fs-http', 'How the web works', 'HTTP methods, status codes, JSON and what an API is.', ['HTTP', 'REST API']),
      ], 'A responsive landing page plus a small JavaScript app using a public API.', 'You can build interactive pages with plain JavaScript.'),
      p('Frontend with React', 4, [
        t('fs-react', 'React fundamentals', 'Components, props, state, hooks, forms and conditional rendering.', ['React', 'React.js']),
        t('fs-routing', 'Routing and API integration', 'React Router, fetching data, loading/error states.', ['React Router', 'React', 'REST API']),
        t('fs-styling', 'Styling a real UI', 'Tailwind CSS or Bootstrap, consistent spacing, and basic accessibility.', ['Tailwind CSS', 'Bootstrap', 'CSS']),
        t('fs-state', 'State management basics', 'Context API, and when Redux Toolkit is worth it.', ['Redux', 'Context API', 'React']),
      ], 'A React front end for a listing app (jobs, products or movies) with search and details pages.', 'You can build a multi-page React UI that talks to an API.'),
      p('Backend and database', 4, [
        t('fs-backend', 'One backend stack', 'Node.js with Express, or Java with Spring Boot: routes, controllers and project structure.', ['Node.js', 'Express', 'Java', 'Spring Boot']),
        t('fs-database', 'Database and ORM', 'MySQL/PostgreSQL with SQL, or MongoDB; models, relationships and queries.', ['SQL', 'MySQL', 'PostgreSQL', 'MongoDB']),
        t('fs-rest', 'REST API design', 'CRUD endpoints, validation, status codes and error handling.', ['REST API']),
        t('fs-postman', 'API testing with Postman', 'Test every endpoint before connecting the frontend.', ['Postman', 'API Testing']),
      ], 'The backend API for your React app, tested in Postman.', 'Your frontend and backend talk to each other through your own API.'),
      p('Authentication and complete features', 3, [
        t('fs-auth', 'Login and protected routes', 'Password hashing, JWT or session login, protected pages and role checks.', ['Authentication', 'JWT']),
        t('fs-features', 'Real features', 'Search, filters, pagination, file/image upload and email OTP or reset flows.', ['REST API', 'File Upload']),
        t('fs-validation-security', 'Validation and basic security', 'Input validation, CORS, environment variables and never committing secrets.', ['Security', 'CORS']),
        t('fs-testing', 'Basic testing', 'A few backend tests and manual test cases for main flows.', ['Testing', 'Unit Testing']),
      ], 'One complete app: signup/login, create/read/update/delete, search - for a real use case.', 'You have a full app with users, not just screens.'),
      p('Deployment and polish', 3, [
        t('fs-deploy', 'Deploy frontend, backend and database', 'Free hosting for each part, environment variables, and a single live link to share.', ['Deployment', 'Render', 'Netlify', 'Vercel']),
        t('fs-docker', 'Docker basics', 'Containerise the backend so it runs the same everywhere.', ['Docker']),
        t('fs-polish', 'Polish and README', 'Empty/loading/error states, screenshots and a README explaining features and setup.', ['GitHub', 'Portfolio']),
        t('fs-second-project', 'A second, different project', 'A different domain (for example finance tracker after a booking app) to show range.', ['Full Stack Development']),
      ], 'Deploy your main project live and share the link on your resume and LinkedIn.', 'Anyone can open your live project and understand what it does.'),
      p('Interview preparation and applying', 2, [
        t('fs-interview-js-react', 'JavaScript and React questions', 'Closures, promises, hooks, re-renders and state management.', ['JavaScript', 'React', 'Interview Preparation']),
        t('fs-interview-backend', 'Backend and database questions', 'REST, JWT, SQL joins, indexes and your schema choices.', ['REST API', 'SQL', 'Interview Preparation']),
        t('fs-dsa', 'DSA for coding rounds', 'Arrays, strings, hash maps and basic recursion.', ['Data Structures', 'Algorithms']),
        t('fs-apply', 'Applying with a routine', 'Daily applications with live project links on the resume.', ['Job Search']),
      ], 'A portfolio page linking your live projects and GitHub.', 'You are applying regularly with proof of work.'),
    ],
  ),

  r(
    'Java Developer',
    'The classic enterprise path: core Java, SQL, Spring Boot and REST APIs.',
    5,
    'Start applying once your Spring Boot project with login is deployed or demo-ready (Phase 5). Service companies also hire on core Java + SQL + aptitude, so campus/off-campus drives are worth attempting from Phase 3.',
    ['Java Developer Intern', 'Associate Software Engineer (Java)', 'Junior Java Developer', 'Software Engineer Trainee'],
    ['Core Java: OOP, collections, exceptions, multithreading basics', 'SQL queries and joins', 'Spring Boot, REST APIs, JPA/Hibernate and Spring Security/JWT', 'DSA and aptitude for service-company rounds'],
    [
      p('Core Java foundations', 4, [
        t('java-basics', 'Java syntax and basics', 'Variables, data types, operators, conditions, loops, methods and arrays; compile and run from an IDE like IntelliJ or Eclipse.', ['Java']),
        t('java-oop', 'Object-oriented programming', 'Classes, objects, inheritance, polymorphism, abstraction, encapsulation, interfaces and abstract classes.', ['Java', 'OOP']),
        t('java-strings', 'Strings and wrapper classes', 'String immutability, StringBuilder, and common String methods asked in interviews.', ['Java']),
        t('java-practice', 'Coding practice in Java', 'Pattern, number and array problems to build speed and accuracy.', ['Java', 'Problem Solving']),
      ], 'A console banking or library system using classes and objects.', 'You can write clean OOP Java without looking up syntax.'),
      p('Java depth: collections and exceptions', 3, [
        t('java-collections', 'Collections framework', 'List, Set, Map, Queue - implementations, when to use each, and sorting with Comparator.', ['Java', 'Collections', 'Data Structures']),
        t('java-exceptions', 'Exception handling', 'Checked vs unchecked, try-catch-finally, custom exceptions.', ['Java']),
        t('java-streams', 'Java 8 features', 'Lambda expressions, Stream API, Optional and functional interfaces.', ['Java', 'Java 8']),
        t('java-threads', 'Multithreading basics', 'Thread lifecycle, Runnable, synchronized - concept level for interviews.', ['Java', 'Multithreading']),
      ], 'Rebuild your console project using collections and proper exception handling.', 'You can answer core Java interview questions with examples.'),
      p('SQL, JDBC, Maven and Git', 3, [
        t('java-sql', 'SQL with MySQL', 'SELECT, JOIN, GROUP BY, subqueries, DDL/DML and normalisation basics.', ['SQL', 'MySQL']),
        t('java-jdbc', 'JDBC', 'Connecting Java to MySQL, PreparedStatement and CRUD from code.', ['JDBC', 'Java', 'MySQL']),
        t('java-maven', 'Maven and project structure', 'pom.xml, dependencies, build lifecycle and packaging a jar.', ['Maven', 'Java']),
        t('java-git', 'Git and GitHub', 'Commits, branches and pushing projects with a README.', ['Git', 'GitHub']),
      ], 'A Java + MySQL CRUD app (for example student or product management) using JDBC.', 'Your Java code talks to a real database.'),
      p('Spring Boot and REST APIs', 4, [
        t('java-spring-core', 'Spring basics', 'Dependency injection, beans, annotations and how Spring Boot auto-configuration helps.', ['Spring', 'Spring Boot', 'Java']),
        t('java-spring-rest', 'REST APIs with Spring Boot', 'Controllers, request mapping, DTOs, validation and proper status codes.', ['Spring Boot', 'REST API']),
        t('java-jpa', 'Spring Data JPA and Hibernate', 'Entities, repositories, relationships and derived queries.', ['JPA', 'Hibernate', 'Spring Boot']),
        t('java-postman', 'Testing APIs', 'Postman collections and basic unit tests with JUnit and Mockito.', ['Postman', 'JUnit', 'Unit Testing']),
      ], 'A Spring Boot REST API with a database - for example a job portal or booking system backend.', 'You can build a layered Spring Boot API (controller-service-repository).'),
      p('Security, frontend basics and deployment', 3, [
        t('java-security', 'Spring Security and JWT', 'Login, password hashing with BCrypt, JWT tokens and role-based access.', ['Spring Security', 'JWT', 'Authentication']),
        t('java-frontend', 'HTML, CSS and JavaScript basics', 'Enough frontend to build simple pages that call your API (or basic React if you prefer).', ['HTML', 'CSS', 'JavaScript']),
        t('java-deploy', 'Deploy your project', 'Docker basics, environment variables and deploying free with a hosted MySQL-compatible database.', ['Docker', 'Deployment', 'Render']),
        t('java-readme', 'Project documentation', 'README with features, API list, screenshots and live link.', ['GitHub', 'Portfolio']),
      ], 'One complete deployed project: Spring Boot API + simple UI + login, with a live link.', 'You have a project you can demo to any interviewer.'),
      p('DSA, aptitude and interview preparation', 3, [
        t('java-dsa', 'Data structures and algorithms', 'Arrays, strings, linked lists, stacks, queues, trees basics and sorting/searching.', ['Data Structures', 'Algorithms']),
        t('java-core-subjects', 'Core subjects', 'DBMS, operating systems and computer networks basics for fresher rounds.', ['DBMS', 'Operating Systems', 'Computer Networks']),
        t('java-aptitude', 'Aptitude practice', 'Quantitative, logical reasoning and verbal practice for service-company tests.', ['Aptitude']),
        t('java-apply', 'Applying with a routine', 'Daily applications; tailor the resume to Java roles and keep project links visible.', ['Job Search']),
      ], 'A one-page Java resume with live project and GitHub links.', 'You are applying regularly and ready for coding + technical rounds.'),
    ],
  ),

  r(
    'Python Developer',
    'Python for backend and automation: core language, SQL, and Django or FastAPI.',
    5,
    'Start applying once one web project with login and a database is deployed (Phase 5). Python automation/scripting internships can start from Phase 3.',
    ['Python Developer Intern', 'Junior Python Developer', 'Backend Developer (Python)', 'Software Engineer Trainee'],
    ['Python core: data structures, OOP, decorators, generators', 'SQL and ORM queries', 'Django/FastAPI: routing, auth, REST APIs', 'Basic DSA in Python'],
    [
      p('Python foundations', 3, [
        t('py-basics', 'Python syntax and basics', 'Variables, data types, conditions, loops, functions and string methods.', ['Python']),
        t('py-structures', 'Built-in data structures', 'Lists, tuples, sets, dictionaries, comprehensions and slicing.', ['Python', 'Data Structures']),
        t('py-files-errors', 'Files and error handling', 'Reading/writing files, try-except, and working with JSON/CSV.', ['Python']),
        t('py-git', 'Git and GitHub', 'Commits, branches and READMEs for every project.', ['Git', 'GitHub']),
      ], 'A command-line expense tracker that saves data to a file.', 'You can write Python scripts to solve everyday problems.'),
      p('Python depth', 2, [
        t('py-oop', 'Object-oriented Python', 'Classes, inheritance, dunder methods and dataclasses basics.', ['Python', 'OOP']),
        t('py-modules', 'Modules, packages and virtual environments', 'pip, venv, requirements.txt and organising code into modules.', ['Python', 'pip']),
        t('py-advanced', 'Decorators, generators and iterators', 'What they are and simple examples - common interview topics.', ['Python']),
        t('py-apis-scripts', 'Working with APIs from Python', 'requests library, calling public APIs and handling JSON responses.', ['Python', 'REST API']),
      ], 'An automation script, for example fetching API data and generating a report file.', 'Your Python is organised, not one long script.'),
      p('SQL and your first web framework', 4, [
        t('py-sql', 'SQL fundamentals', 'SELECT, JOIN, GROUP BY and database design in MySQL or PostgreSQL.', ['SQL', 'MySQL', 'PostgreSQL']),
        t('py-framework', 'Django or FastAPI basics', 'Pick one: Django (batteries included) or FastAPI (API-first). Routing, views/endpoints and templates or JSON responses.', ['Django', 'FastAPI', 'Python']),
        t('py-orm', 'ORM and models', 'Defining models, migrations and querying through the ORM.', ['Django ORM', 'SQLAlchemy', 'Django', 'FastAPI']),
        t('py-http-rest', 'HTTP and REST basics', 'Methods, status codes and designing CRUD endpoints.', ['HTTP', 'REST API']),
      ], 'A CRUD web app - for example a notes or task manager - with a database.', 'You can build a database-backed web app in Python.'),
      p('APIs, authentication and testing', 4, [
        t('py-rest-api', 'REST APIs properly', 'Django REST Framework or FastAPI routers, serializers/schemas and validation.', ['Django REST Framework', 'FastAPI', 'REST API']),
        t('py-auth', 'Authentication', 'Login, password hashing, JWT or session auth and permissions.', ['Authentication', 'JWT', 'Django']),
        t('py-testing', 'Testing with pytest', 'Unit tests for functions and API endpoints.', ['pytest', 'Unit Testing', 'Testing']),
        t('py-postman', 'API testing with Postman', 'Checking endpoints, auth headers and error responses.', ['Postman', 'API Testing']),
      ], 'Turn your CRUD app into a proper API with login, tested in Postman.', 'Your API is secure and documented.'),
      p('Deployment and backend basics', 3, [
        t('py-deploy', 'Deploy your app', 'Environment variables, gunicorn/uvicorn basics, free hosting and a hosted database.', ['Deployment', 'Render', 'Docker']),
        t('py-docker', 'Docker basics', 'Dockerfile and running your app in a container.', ['Docker']),
        t('py-caching-tasks', 'Caching and background tasks (basics)', 'What Redis and Celery are used for, at a concept level.', ['Redis', 'Celery']),
        t('py-frontend-basics', 'HTML, CSS and JavaScript basics', 'Enough to build simple pages or understand the frontend you work with.', ['HTML', 'CSS', 'JavaScript']),
      ], 'Deploy your project live with a README and screenshots.', 'You have a live Python project to show.'),
      p('Interview preparation and applying', 2, [
        t('py-interview-core', 'Python interview questions', 'Mutable vs immutable, decorators, generators, GIL basics and OOP in Python.', ['Python', 'Interview Preparation']),
        t('py-dsa', 'DSA in Python', 'Arrays, strings, hash maps and basic recursion for coding rounds.', ['Data Structures', 'Algorithms']),
        t('py-core-subjects', 'DBMS and OS basics', 'Normalisation, indexes, processes vs threads at fresher level.', ['DBMS', 'Operating Systems']),
        t('py-apply', 'Applying with a routine', 'Daily applications to Python internships and junior roles.', ['Job Search']),
      ], 'A resume with live project, GitHub and skills matched to Python roles.', 'You are applying regularly and interview-ready on Python basics.'),
    ],
  ),

  r(
    'React Developer',
    'Specialise in React: modern JavaScript, components, state and real product UIs.',
    4,
    'Start applying for internships once you can build a React app with routing and API data (Phase 4). For junior React roles, add TypeScript and one polished deployed project (Phase 5) while you apply.',
    ['React Developer Intern', 'Junior React Developer', 'Frontend Developer (React)', 'UI Developer'],
    ['JavaScript core asked in every React interview', 'Hooks, state management and re-render behaviour', 'Forms, routing and API integration', 'Building a small component live'],
    [
      p('Prerequisites: HTML, CSS and JavaScript', 3, [
        t('react-html-css', 'HTML and CSS', 'Semantic HTML, Flexbox/Grid and responsive design - React does not replace these.', ['HTML', 'CSS', 'Responsive Design']),
        t('react-javascript', 'Modern JavaScript', 'ES6+, array methods, destructuring, modules, promises and async/await.', ['JavaScript', 'ES6']),
        t('react-git', 'Git and GitHub', 'Commits, branches and deploying practice projects.', ['Git', 'GitHub']),
        t('react-tooling', 'Node, npm and Vite basics', 'Installing packages, running a dev server and building for production.', ['Node.js', 'npm', 'Vite']),
      ], 'A responsive page plus a JavaScript app using a public API - without React yet.', 'Your JavaScript is strong enough that React feels easy.'),
      p('React core', 3, [
        t('react-components', 'Components, JSX and props', 'Splitting UI into components, passing props and composing layouts.', ['React', 'React.js', 'JavaScript']),
        t('react-state', 'State and events', 'useState, handling inputs and forms, lists and keys, conditional rendering.', ['React', 'React Hooks']),
        t('react-effects', 'Effects and data fetching', 'useEffect, fetching APIs, loading/error states and cleanup.', ['React', 'REST API']),
        t('react-hooks-more', 'More hooks', 'useRef, useMemo, useCallback and writing custom hooks.', ['React', 'React Hooks']),
      ], 'A search-and-list app (movies, products or jobs) using a public API.', 'You can build a React app from an empty folder.'),
      p('Routing, forms and real app structure', 3, [
        t('react-router', 'React Router', 'Routes, nested routes, URL params, protected routes and navigation.', ['React Router', 'React']),
        t('react-forms', 'Forms and validation', 'Controlled forms, validation messages and submitting to an API.', ['React', 'JavaScript']),
        t('react-structure', 'Project structure', 'Organising components, pages, services and utilities so a team can read your code.', ['React']),
        t('react-styling', 'Styling approach', 'Tailwind CSS or CSS modules, consistently across the app.', ['Tailwind CSS', 'CSS']),
      ], 'A multi-page app with a details page, forms and proper navigation.', 'Your app looks and behaves like a real product.'),
      p('State management and TypeScript', 3, [
        t('react-context', 'Context API', 'Sharing auth/theme/cart state without prop drilling.', ['Context API', 'React']),
        t('react-redux', 'Redux Toolkit basics', 'Store, slices, async thunks - and when Redux is overkill.', ['Redux', 'React']),
        t('react-typescript', 'TypeScript with React', 'Typing props, state and API responses.', ['TypeScript', 'React']),
        t('react-auth-ui', 'Auth flows on the frontend', 'Login forms, storing tokens safely at a basic level, and protected pages.', ['Authentication', 'React', 'JWT']),
      ], 'Add login and global state to your multi-page app.', 'You can handle app-wide state and typed code.'),
      p('Quality: testing, performance, deployment', 2, [
        t('react-testing', 'Component testing basics', 'React Testing Library: rendering, clicking and asserting text.', ['Testing', 'React Testing Library']),
        t('react-performance', 'Performance basics', 'Avoiding needless re-renders, lazy loading routes and optimising images.', ['React', 'Performance']),
        t('react-accessibility', 'Accessibility basics', 'Labels, focus states, keyboard navigation and semantic elements.', ['Accessibility', 'HTML']),
        t('react-deploy', 'Deploy live', 'Netlify or Vercel deployment with environment variables and a shareable link.', ['Deployment', 'Netlify', 'Vercel']),
      ], 'One polished, deployed React project with README and screenshots.', 'You have proof of work you can demo.'),
      p('Interview preparation and applying', 2, [
        t('react-interview-js', 'JavaScript interview revision', 'Closures, this, promises, event loop and array methods.', ['JavaScript', 'Interview Preparation']),
        t('react-interview-react', 'React interview questions', 'Virtual DOM, keys, hooks rules, controlled inputs and state lifting.', ['React', 'Interview Preparation']),
        t('react-machine-coding', 'Machine-coding practice', 'Build a todo, accordion, modal or search UI in 45-60 minutes.', ['React', 'Problem Solving']),
        t('react-apply', 'Applying with a routine', 'Daily applications with live links on the resume.', ['Job Search']),
      ], 'A portfolio linking 2-3 React projects with live demos.', 'You are applying regularly and ready for React rounds.'),
    ],
  ),

  r(
    'Node.js Developer',
    'JavaScript on the server: Express APIs, databases, auth and deployment.',
    4,
    'Start applying for internships once you have an Express API with login and a database (Phase 4). Junior roles usually also expect one deployed project, so keep building Phase 5 while applying.',
    ['Node.js Developer Intern', 'Junior Backend Developer (Node.js)', 'MERN Developer Intern', 'API Developer'],
    ['JavaScript async concepts: event loop, promises', 'Express middleware, routing and error handling', 'MongoDB/SQL queries and schema design', 'JWT authentication and API security basics'],
    [
      p('JavaScript and Node foundations', 3, [
        t('node-javascript', 'Modern JavaScript', 'ES6+, destructuring, modules, promises and async/await - Node is JavaScript first.', ['JavaScript', 'ES6']),
        t('node-runtime', 'How Node.js works', 'Event loop, non-blocking I/O, npm and package.json, and core modules like fs and path.', ['Node.js', 'npm']),
        t('node-git', 'Git and GitHub', 'Commits, branches, .gitignore for node_modules and .env.', ['Git', 'GitHub']),
        t('node-http', 'HTTP basics', 'Methods, status codes, headers, JSON and REST ideas.', ['HTTP', 'REST API']),
      ], 'A command-line tool or a plain Node HTTP server with a few routes.', 'You understand what Node does differently from browser JavaScript.'),
      p('Express and REST APIs', 3, [
        t('node-express', 'Express fundamentals', 'Routing, middleware, request/response objects and serving static files.', ['Express', 'Node.js']),
        t('node-rest', 'REST API design', 'CRUD endpoints, status codes, validation and central error handling.', ['REST API', 'Express']),
        t('node-structure', 'Project structure', 'Routes, controllers, services and models in separate folders.', ['Node.js', 'Express']),
        t('node-postman', 'Testing with Postman', 'Collections for every endpoint, including error cases.', ['Postman', 'API Testing']),
      ], 'A CRUD API for tasks, notes or products (in-memory or file data first).', 'You can structure and build an Express API cleanly.'),
      p('Databases: MongoDB and SQL', 3, [
        t('node-mongodb', 'MongoDB and Mongoose', 'Schemas, models, CRUD, relationships with populate, and indexes basics.', ['MongoDB', 'Mongoose', 'Node.js']),
        t('node-sql', 'SQL basics', 'SELECT, JOIN and design basics in MySQL/PostgreSQL - many Node jobs still use SQL.', ['SQL', 'MySQL', 'PostgreSQL']),
        t('node-validation', 'Validation', 'Validating request bodies with a library like Zod or Joi and returning clear errors.', ['Express', 'Validation']),
        t('node-pagination', 'Search, filters and pagination', 'List endpoints that handle real data volumes.', ['REST API', 'MongoDB']),
      ], 'Connect your API to MongoDB with proper schemas and validation.', 'Your API stores real data safely.'),
      p('Authentication and security', 3, [
        t('node-auth', 'Authentication with JWT', 'Signup/login, bcrypt password hashing, JWT tokens and protected routes.', ['Authentication', 'JWT', 'Node.js']),
        t('node-authorisation', 'Roles and permissions', 'Admin vs user access checks in middleware.', ['Authentication', 'Express']),
        t('node-security', 'API security basics', 'Helmet, CORS, rate limiting, environment variables and never committing secrets.', ['Security', 'CORS', 'Express']),
        t('node-files-email', 'File uploads and email', 'Multer uploads and sending OTP/reset emails via an email API.', ['File Upload', 'Email', 'Node.js']),
      ], 'Add signup/login, roles and one email flow to your API project.', 'Your API handles users like a real product.'),
      p('Testing, deployment and depth', 3, [
        t('node-testing', 'API tests', 'Jest and Supertest basics for endpoints.', ['Jest', 'Unit Testing', 'Testing']),
        t('node-deploy', 'Deploy your API', 'Free hosting, hosted MongoDB Atlas, environment variables and health checks.', ['Deployment', 'Render', 'MongoDB Atlas']),
        t('node-docker', 'Docker basics', 'Dockerfile for a Node app and running it anywhere.', ['Docker']),
        t('node-caching-queues', 'Caching and queues (basics)', 'What Redis and background job queues are for.', ['Redis', 'Caching']),
      ], 'Deploy your API live and document it in the README.', 'You have a live backend you can demo.'),
      p('Interview preparation and applying', 2, [
        t('node-interview-js', 'JavaScript interview revision', 'Closures, this, promises, event loop and prototypal inheritance basics.', ['JavaScript', 'Interview Preparation']),
        t('node-interview-node', 'Node and Express questions', 'Middleware, event loop phases, streams basics and error handling.', ['Node.js', 'Express', 'Interview Preparation']),
        t('node-dsa', 'DSA for coding rounds', 'Arrays, strings and hash maps in JavaScript.', ['Data Structures', 'Algorithms']),
        t('node-apply', 'Applying with a routine', 'Daily applications; mention MERN only if you also know React honestly.', ['Job Search']),
      ], 'A resume with live API link, GitHub and honest skills.', 'You are applying regularly and ready for Node rounds.'),
    ],
  ),

  r(
    'Software Engineer',
    'The generalist path companies hire for: one language, DSA, core subjects and a real project.',
    4,
    'Campus and service-company drives often start before you feel ready - attempt them from Phase 4 while you keep building. Product-company applications make more sense once DSA and one strong project are in place (Phase 5).',
    ['Software Engineer Trainee', 'Associate Software Engineer', 'Graduate Engineer Trainee', 'SDE Intern'],
    ['DSA: arrays, strings, trees, graphs basics', 'OOP, DBMS, OS and computer networks', 'One language in depth (Java, C++ or Python)', 'Aptitude and HR round preparation'],
    [
      p('One programming language, properly', 4, [
        t('se-language', 'Pick and learn one language', 'Java, C++ or Python: syntax, functions, arrays/strings and problem solving. Depth beats collecting languages.', ['Java', 'C++', 'Python']),
        t('se-oop', 'Object-oriented programming', 'Classes, inheritance, polymorphism, abstraction and encapsulation with examples.', ['OOP', 'Java', 'C++']),
        t('se-git', 'Git and GitHub', 'Version control for every practice and project repo.', ['Git', 'GitHub']),
        t('se-debugging', 'Debugging and clean code', 'Reading error messages, using a debugger, and naming things clearly.', ['Problem Solving']),
      ], 'A console application in your language using OOP properly.', 'You can code solutions without syntax struggles.'),
      p('Data structures and algorithms', 5, [
        t('se-dsa-arrays', 'Arrays, strings and hashing', 'Two pointers, sliding window, prefix sums and hash-map problems.', ['Data Structures', 'Algorithms']),
        t('se-dsa-linked', 'Linked lists, stacks and queues', 'Implementations and classic problems on each.', ['Data Structures', 'Algorithms']),
        t('se-dsa-trees', 'Trees, heaps and graphs basics', 'Traversals, BST, heap use cases, BFS/DFS.', ['Data Structures', 'Algorithms']),
        t('se-dsa-sorting', 'Sorting, searching and complexity', 'Binary search, merge/quick sort ideas, and Big-O analysis.', ['Algorithms', 'Data Structures']),
      ], 'Solve 80-120 problems across topics and note patterns you repeat.', 'You can approach an unseen coding question methodically.'),
      p('Core computer science subjects', 4, [
        t('se-dbms', 'DBMS and SQL', 'Normalisation, keys, indexes, transactions, and SQL joins/group by.', ['DBMS', 'SQL', 'MySQL']),
        t('se-os', 'Operating systems', 'Processes vs threads, scheduling, memory management and deadlocks at fresher level.', ['Operating Systems']),
        t('se-cn', 'Computer networks', 'OSI/TCP-IP, HTTP, DNS and what happens when you open a website.', ['Computer Networks', 'HTTP']),
        t('se-aptitude', 'Aptitude', 'Quantitative, logical reasoning and verbal practice for screening tests.', ['Aptitude']),
      ], 'Write short revision notes for DBMS, OS and CN in your own words.', 'You can answer standard core-subject questions.'),
      p('Development skills and a real project', 4, [
        t('se-web', 'Web development basics', 'HTML, CSS, JavaScript and how frontend talks to a backend API.', ['HTML', 'CSS', 'JavaScript']),
        t('se-backend', 'One backend stack', 'Spring Boot, Django or Express: REST APIs with a database and login.', ['Spring Boot', 'Django', 'Express', 'REST API']),
        t('se-project', 'One complete project', 'A real use case, deployed live, with README, screenshots and clean commits.', ['Full Stack Development', 'Deployment']),
        t('se-testing', 'Testing basics', 'Unit tests and manual testing of main flows.', ['Testing', 'Unit Testing']),
      ], 'Deploy your project live and be ready to explain every design choice.', 'You have proof you can build software, not only solve problems.'),
      p('System design basics and depth', 3, [
        t('se-system-design', 'System design basics', 'Client-server, load balancers, caching, databases at scale - high level only for freshers.', ['System Design']),
        t('se-design-patterns', 'Design patterns (common ones)', 'Singleton, factory and observer - recognise and explain simply.', ['Design Patterns', 'OOP']),
        t('se-second-project', 'Second project or open source', 'A different project, or small contributions to an open-source repo.', ['GitHub', 'Open Source']),
        t('se-resume', 'Resume that passes screening', 'One page, quantified project bullets, skills you can actually defend.', ['Resume']),
      ], 'A one-page resume plus project links, reviewed by a senior or peer.', 'Your profile is ready for screening rounds.'),
      p('Interview preparation and applying', 2, [
        t('se-mock', 'Mock interviews', 'Timed coding plus explaining your thinking out loud.', ['Interview Preparation']),
        t('se-hr', 'HR round preparation', 'Tell me about yourself, why this company, strengths with examples.', ['Interview Preparation']),
        t('se-company-prep', 'Company-specific preparation', 'Previous-year questions and pattern for each company you apply to.', ['Interview Preparation', 'Aptitude']),
        t('se-apply', 'Applying with a routine', 'Campus, off-campus and referral applications tracked in one place.', ['Job Search']),
      ], 'An application tracker you update daily.', 'You are in active interview pipelines, not only preparing.'),
    ],
  ),

  r(
    'QA Tester',
    'Find bugs before users do: manual testing first, then API and automation testing.',
    3,
    'Start applying for manual QA internships once you can write test cases and bug reports well (Phase 3). Automation roles need Phase 4-5, so keep learning while you apply.',
    ['QA Tester Intern', 'Manual Test Engineer', 'Junior QA Engineer', 'Automation Tester Trainee'],
    ['Testing types, SDLC/STLC and test design techniques', 'Writing clear test cases and bug reports', 'SQL and API testing with Postman', 'Selenium or Playwright basics for automation roles'],
    [
      p('Testing fundamentals', 2, [
        t('qa-basics', 'What software testing is', 'Verification vs validation, why testing matters, and quality basics.', ['Software Testing', 'Manual Testing']),
        t('qa-sdlc-stlc', 'SDLC and STLC', 'Development and testing life cycles, Agile/Scrum basics and where QA fits.', ['SDLC', 'STLC', 'Agile']),
        t('qa-types', 'Types and levels of testing', 'Unit, integration, system, UAT; functional vs non-functional; smoke, sanity and regression.', ['Software Testing', 'Regression Testing']),
        t('qa-techniques', 'Test design techniques', 'Boundary value analysis, equivalence partitioning and decision tables.', ['Manual Testing', 'Test Cases']),
      ], 'Test a login form on paper: list scenarios using boundary values.', 'You can explain testing concepts in simple words.'),
      p('Manual testing in practice', 3, [
        t('qa-test-cases', 'Writing test cases', 'Test scenarios vs test cases, steps, expected results and priority/severity.', ['Test Cases', 'Manual Testing']),
        t('qa-bug-reports', 'Bug reporting', 'Clear titles, steps to reproduce, screenshots/video, severity vs priority, and bug life cycle.', ['Bug Reporting', 'Jira']),
        t('qa-tools', 'Test management and bug tools', 'Jira basics: creating issues, boards and tracking a bug to closure.', ['Jira', 'Bug Reporting']),
        t('qa-web-mobile', 'Web and mobile testing', 'Cross-browser checks, responsive testing and common mobile test scenarios.', ['Manual Testing', 'Mobile Testing']),
      ], 'Fully test a public website feature and produce test cases plus 5-10 real bug reports.', 'You have a sample test document to show employers.'),
      p('SQL and API testing', 3, [
        t('qa-sql', 'SQL for testers', 'SELECT, WHERE, JOIN and verifying data in the database after UI actions.', ['SQL', 'MySQL']),
        t('qa-api', 'API testing with Postman', 'GET/POST/PUT/DELETE, status codes, headers, auth tokens and assertions.', ['Postman', 'API Testing', 'REST API']),
        t('qa-json', 'JSON and HTTP basics', 'Reading request/response bodies and common status codes.', ['HTTP', 'JSON', 'REST API']),
        t('qa-git', 'Git basics', 'Clone, pull and branches - enough to work with a dev team and automation code.', ['Git', 'GitHub']),
      ], 'Test a public API in Postman with a saved collection and test scripts.', 'You can test beyond the UI.'),
      p('Automation testing', 4, [
        t('qa-language', 'One language for automation', 'Java, Python or JavaScript basics - enough to write test scripts.', ['Java', 'Python', 'JavaScript']),
        t('qa-selenium', 'Selenium or Playwright', 'Locators, waits, handling dropdowns/alerts/frames, and assertions. Playwright is a modern alternative.', ['Selenium', 'Playwright', 'Automation Testing']),
        t('qa-framework', 'Test framework basics', 'Page Object Model, TestNG/JUnit or pytest, and readable test structure.', ['TestNG', 'JUnit', 'pytest', 'Automation Testing']),
        t('qa-data-driven', 'Data-driven tests and reports', 'Reading test data from files and generating simple reports.', ['Automation Testing', 'Selenium']),
      ], 'Automate login, search and one form flow of a demo site with assertions.', 'Your automation actually verifies behaviour, not only clicks.'),
      p('CI, tools and QA depth', 2, [
        t('qa-ci', 'CI basics', 'Running tests in GitHub Actions or Jenkins on every push, at a basic level.', ['GitHub Actions', 'Jenkins', 'CI/CD']),
        t('qa-performance', 'Performance testing awareness', 'What JMeter does and when load testing is needed - concept level.', ['JMeter', 'Performance Testing']),
        t('qa-agile-qa', 'QA in Agile teams', 'Sprint testing, regression suites, exploratory testing and release checklists.', ['Agile', 'Regression Testing']),
        t('qa-portfolio', 'QA portfolio', 'GitHub repo with manual test docs, Postman collection and automation code.', ['GitHub', 'Portfolio']),
      ], 'Publish your automation repo with a README explaining coverage.', 'Employers can see your testing work.'),
      p('Interview preparation and applying', 2, [
        t('qa-interview-manual', 'Manual testing questions', 'Severity vs priority, smoke vs sanity, regression, and bug life cycle.', ['Manual Testing', 'Interview Preparation']),
        t('qa-interview-scenarios', 'Scenario questions', 'How to test a login page, ATM, lift or e-commerce checkout.', ['Software Testing', 'Interview Preparation']),
        t('qa-interview-sql-api', 'SQL and API questions', 'Joins, status codes and Postman workflows.', ['SQL', 'API Testing', 'Interview Preparation']),
        t('qa-apply', 'Applying with a routine', 'Daily applications to QA internships and junior roles.', ['Job Search']),
      ], 'A resume highlighting test docs, tools and automation repo links.', 'You are applying regularly and ready for QA rounds.'),
    ],
  ),

  r(
    'Data Analyst',
    'Turn data into decisions: Excel, SQL, Python and dashboards.',
    4,
    'Start applying once you can query with SQL and build a clean dashboard (Phase 4). Data analyst internships often accept Excel + SQL, so attempt those from Phase 3.',
    ['Data Analyst Intern', 'Junior Data Analyst', 'Business Analyst Trainee', 'MIS / Reporting Analyst'],
    ['SQL: joins, group by, window functions', 'Excel: pivot tables, lookups, formulas', 'Statistics basics and explaining insights', 'Case questions: how would you analyse this business problem'],
    [
      p('Excel and statistics foundations', 3, [
        t('da-excel', 'Excel essentials', 'Formulas, sorting/filtering, conditional formatting and clean data habits.', ['Excel', 'Microsoft Excel']),
        t('da-excel-advanced', 'Pivot tables and lookups', 'Pivot tables/charts, VLOOKUP/XLOOKUP, INDEX-MATCH and IF formulas.', ['Excel', 'Pivot Tables']),
        t('da-statistics', 'Statistics basics', 'Mean, median, mode, variance, standard deviation, distributions and correlation.', ['Statistics']),
        t('da-data-cleaning', 'Data cleaning in Excel', 'Removing duplicates, handling blanks, text functions and date handling.', ['Excel', 'Data Cleaning']),
      ], 'Analyse a sales dataset in Excel: clean it, pivot it, and write 5 insights.', 'You can answer business questions from a spreadsheet.'),
      p('SQL for analysis', 3, [
        t('da-sql-basics', 'SQL fundamentals', 'SELECT, WHERE, ORDER BY, LIMIT and aggregate functions.', ['SQL', 'MySQL', 'PostgreSQL']),
        t('da-sql-joins', 'Joins and grouping', 'INNER/LEFT joins, GROUP BY, HAVING and subqueries.', ['SQL']),
        t('da-sql-window', 'Window functions and CTEs', 'ROW_NUMBER, RANK, running totals and WITH clauses - heavily asked in interviews.', ['SQL']),
        t('da-db-basics', 'Database basics', 'Tables, keys, relationships and how business data is stored.', ['Database', 'SQL']),
      ], 'Solve 30+ SQL problems on a sample e-commerce database.', 'You can pull and shape data yourself instead of waiting for extracts.'),
      p('Python for data analysis', 4, [
        t('da-python', 'Python basics', 'Variables, loops, functions, lists and dictionaries.', ['Python']),
        t('da-pandas', 'Pandas', 'DataFrames, filtering, groupby, merging and handling missing values.', ['Pandas', 'Python', 'Data Analysis']),
        t('da-numpy', 'NumPy basics', 'Arrays and vectorised operations used under pandas.', ['NumPy', 'Python']),
        t('da-visualisation-py', 'Charts in Python', 'Matplotlib/Seaborn: bar, line, scatter and histograms with clear labels.', ['Matplotlib', 'Seaborn', 'Data Visualization']),
      ], 'An end-to-end notebook: load, clean, analyse and chart a real dataset with conclusions.', 'You can analyse data beyond Excel limits.'),
      p('Dashboards and business storytelling', 3, [
        t('da-powerbi', 'Power BI or Tableau', 'Connecting data, measures/DAX basics (Power BI), filters and slicers. Pick one tool deeply.', ['Power BI', 'Tableau', 'Data Visualization']),
        t('da-dashboard-design', 'Dashboard design', 'KPIs first, clean layout, consistent colours and no chart junk.', ['Dashboard', 'Data Visualization']),
        t('da-storytelling', 'Presenting insights', 'Structuring findings: what happened, why, and what to do next.', ['Business Analysis', 'Communication']),
        t('da-git', 'Git and GitHub for projects', 'Publish notebooks and dashboard screenshots with READMEs.', ['Git', 'GitHub']),
      ], 'A one-page dashboard answering a business question, with insights written below it.', 'A manager could act on your dashboard without asking you to explain it.'),
      p('Business cases and analyst depth', 3, [
        t('da-case-studies', 'Business case practice', 'Sales drop, churn, funnel conversion - structure the analysis before touching data.', ['Business Analysis', 'Problem Solving']),
        t('da-ab-testing', 'A/B testing basics', 'Hypotheses, control vs variant, significance at a concept level.', ['Statistics', 'A/B Testing']),
        t('da-domain', 'Domain understanding', 'Common metrics for e-commerce, SaaS or finance: conversion, retention, revenue, churn.', ['Business Analysis']),
        t('da-portfolio', 'Portfolio projects', '2-3 projects with business questions, methods and insights - not only charts.', ['Portfolio', 'Data Analysis']),
      ], 'One full case project: question, SQL/Python analysis, dashboard and recommendation.', 'You think like an analyst, not only a tool user.'),
      p('Interview preparation and applying', 2, [
        t('da-interview-sql', 'SQL interview practice', 'Timed join/window-function problems and explaining your query.', ['SQL', 'Interview Preparation']),
        t('da-interview-stats', 'Statistics and Excel questions', 'Averages vs median, correlation vs causation, pivot/lookup questions.', ['Statistics', 'Excel', 'Interview Preparation']),
        t('da-interview-case', 'Case and guesstimate practice', 'Structuring open-ended business questions out loud.', ['Business Analysis', 'Interview Preparation']),
        t('da-apply', 'Applying with a routine', 'Daily applications with portfolio links on the resume.', ['Job Search']),
      ], 'A resume linking dashboard/notebook projects with measurable insights.', 'You are applying regularly and ready for analyst rounds.'),
    ],
  ),
];

function normalizeSkill(skill) {
  return String(skill || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeSkills(skills) {
  const seen = new Set();
  const out = [];
  for (const skill of Array.isArray(skills) ? skills : []) {
    const clean = String(skill || '').trim().slice(0, 50);
    const key = normalizeSkill(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 50) break;
  }
  return out;
}

function getRoadmap(role) {
  return ROADMAPS.find((roadmap) => roadmap.role === role) || null;
}

function allTopics(roadmap) {
  return roadmap.phases.flatMap((phase) => phase.topics);
}

function topicIdsFor(role) {
  const roadmap = getRoadmap(role);
  return roadmap ? allTopics(roadmap).map((topic) => topic.id) : [];
}

function totalDurationWeeks(roadmap) {
  return roadmap.phases.reduce((sum, phase) => sum + phase.durationWeeks, 0);
}

// Validate a submitted completed-topic list against the role curriculum.
// Returns deduped valid ids plus any ids that do not belong to the role.
function validateCompletedTopicIds(role, completedTopicIds) {
  const allowed = new Set(topicIdsFor(role));
  const cleaned = [];
  const invalid = [];
  const seen = new Set();
  for (const id of Array.isArray(completedTopicIds) ? completedTopicIds : []) {
    const clean = String(id || '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    if (allowed.has(clean)) cleaned.push(clean);
    else invalid.push(clean);
  }
  return { valid: invalid.length === 0, cleaned, invalid };
}

function calculatePercent(role, completedTopicIds) {
  const totalTopics = topicIdsFor(role).length;
  const { cleaned } = validateCompletedTopicIds(role, completedTopicIds);
  const completedCount = cleaned.length;
  const percent = totalTopics === 0 ? 0 : Math.round((completedCount / totalTopics) * 100);
  return { completedCount, totalTopics, percent };
}

// A topic is flagged when one of its skills matches a known skill.
// Flagging never completes a topic - the user must tick it themselves.
function topicMatchesKnownSkills(topic, knownSkills) {
  const known = new Set(normalizeSkills(knownSkills).map(normalizeSkill));
  if (known.size === 0) return false;
  return (topic.skills || []).some((skill) => known.has(normalizeSkill(skill)));
}

function tailorRoadmap(roadmap, knownSkills) {
  const known = normalizeSkills(knownSkills);
  return {
    ...roadmap,
    totalTopics: allTopics(roadmap).length,
    totalDurationWeeks: totalDurationWeeks(roadmap),
    durationNote: 'Durations are estimates for steady study - your pace may differ.',
    phases: roadmap.phases.map((phase, index) => ({
      ...phase,
      phaseNumber: index + 1,
      isApplyFromPhase: index + 1 === roadmap.applyFromPhase,
      topics: phase.topics.map((topic) => ({
        ...topic,
        maybeKnown: topicMatchesKnownSkills(topic, known),
      })),
    })),
  };
}

function listRoadmapSummaries() {
  return ROADMAPS.map((roadmap) => ({
    role: roadmap.role,
    summary: roadmap.summary,
    totalPhases: roadmap.phases.length,
    totalTopics: allTopics(roadmap).length,
    totalDurationWeeks: totalDurationWeeks(roadmap),
    applyFromPhase: roadmap.applyFromPhase,
    targetJobTypes: roadmap.targetJobTypes,
  }));
}

module.exports = {
  LEVELS,
  LEVEL_GUIDANCE,
  ROADMAPS,
  ROADMAP_ROLES: CAREER_ROLES,
  getRoadmap,
  listRoadmapSummaries,
  topicIdsFor,
  validateCompletedTopicIds,
  calculatePercent,
  normalizeSkills,
  normalizeSkill,
  topicMatchesKnownSkills,
  tailorRoadmap,
};
