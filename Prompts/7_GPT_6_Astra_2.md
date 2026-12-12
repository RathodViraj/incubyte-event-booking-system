### Prompt 1

Hey I need help. I will describe how I built a 13 GB assessment. I want to paste one journey.md file. Take and understand for me how I build and how I proceed.

Here's what I'm trying to say: you have to give me a .md file that I can attach. Make sure you don't change your information. The process I'm telling you about is just like that. Let's start it.
1. When I receive the assessment, I carefully read it and understand what the core requirements are and what the actual assessment is really about.
2. I upload it to my ChatGPT to build one to-do list to divide this assessment into smaller parts to deliver one by one.
3. ChatGPT helped me divide it into parts. I use ChatGPT, first of all, because I regularly use it and always discuss my technical thinking with it. It's better at understanding what my technical knowledge is or what my preference in technologies is. That's why I use ChatGPT for this task.
4. Before the release we also choose the text.
5. I primarily code in GoLang but there was no GoLang option. In my last internship I was coding in JavaScript, Next.js (which is a Next.js framework), and a MySQL database. I decided to go with Express Node.js in the backend and React and TypeScript for the assessment. In the database I go with PostgreSQL because I regularly use it in many projects. I use Redis to store blacklisted tokens or JWT tokens.


The first to-do list was about all the assignment's asked requirements so it's divided:
1. There was a first module about setting up the project and setting up the Git repo.
2. There was setting up the backend. I also chose the backend-first method with TDD (test-driven development). First I init'd to give the foundation for backend development.
3. There was a module about authentication, where two endpoints were added: registration only for the members and login for the member and admin.
4. There was a module about event creation.
5. There was a module about booking.
6. There was a module about cancellation.


Till now I have covered most of the requirements it asked for so then I started building the frontend sites. I especially mentioned AI to build a unique UI because that will help me to stand out in the competitions.

I built the frontend in the next 3 modules. Once I had a working prototype I started adding the new features, like GST calculation and being allowed to configure manual GST. There was one feature like image upload into events and then the ticket download.

After I delivered I also made some small changes and then I added extra modules, like one staff user who can scan and mark attend. One more module I added was the last module, which I discussed. I think that feature is one most events do not have: splitting the tickets. That's the feature I added lastly.

I would do some UI improvements at the end and also add a little, then refresh token, shareability, and token blacklisting, which was the last one. I use ChatGPT to create todos for each module and I use Anti Gravity to build the assessment. I provided one instruction.md file along with the to-do and the assessment PDF, which is shared by Incubate. These three files help the building agents to understand the assessment, how to build what product, what text to activate to fill, and then follow TDD and solid principles.

As for how I just build, I first of all make it before starting each module: if there is any database schema change needed or I mention it in the to-do, it will change the database. First it creates a constraint, then it fails, and then it adds that in the schema and it will run. This is how TDD works. I follow TDD here and then I build one module by one.

I also keep reviewing or keep testing what AI is coding. There is no pagination so I point that out to AI, no pagination, and I add it to it. There is no max limit on buying a ticket so I also point out that mistake. At the end there was no refresh token blacklisting. 

Yeah that was pretty much my journey. Now generate one .md file, a journey.md file, for me.