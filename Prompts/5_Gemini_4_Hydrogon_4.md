### Prompt 1
Next is moudle 15 
Now we adding one more type of user staff who has resposnsibilty to scan the qr and from that scan qr we can mark attendance 
Currenlty the login for admin and normal user had diffrent endpoint but both have same login page so change move admin login to a new web page and in this new page add staff login; staff login endpoint same endpoint admin has to login or you can create new endpoint if thats better 
Made database change with proper constraints, then code; backend first then frontend
Follow TDD and SOLID princeples 
You have to follow instructions  and more context about assessment is availble in Docs/ folder 

### Prompt 2
Ok so next module is about spliting tickets and sharing 
follow same steps here too

### Prompt 3
Ok now let do some changes in UI 
In member's page event page remove filter container 
Add one filter button to open filter model show all the filter option we have  on the right side bellow container of this filter contianer 
move hype sort filter into that filter 

In event model 
on the left side show primary image on the right side show event name, venue, date, hype, just show lowest price availbe show book @ xyz INR, we have fill color chagning apply that color on the reserv pass button 
on click open one event details button here show all the meta data but skipp this for user: event id and percentage of filled 
you can arrange postion of metadata as you like for better representation 

don't commit after this i've more changes to make...

### Prompt 4
Only commit this don't push it

Ok so now add refresh tokens TTL: 7 D, add token blacklisting use redis for blacklisting
i've added redis url to connect 

And commit this and push both commit together

### Prompt 5
Ok so i done some changes in readme also added  following three documentation .md file:  journey, database-schema, and backend-architecture
journey file contians how i approches this assessment 
Database Schema contain er diagram and db schema related documentation 
Backend architecture contain docmentation of backend 

Also i've added the some screenshots to add in readme.md file 
Don't add all the image add appropiate images only 
Add one toggle to switch b'w dark mode and light mode show only one theme at a time 
Images are alreay store in belonging theme folder in screenshot folder 
Add images at appropirate place in readme file 
All add all the docs file and what they contains in short

Mention AI Usages 
Chatgpt is used to create todo list, insturcrion.md and journey.md file
Antigravity/gemini is used for coding -> used four chats to better token utilization 
Claude is used to generate ER diagram and database schema description 

Add live deployment link: https://incubyte-event-booking-system.vercel.app/

### Prompt 6
Add this three login in readme for try out on live base with endpoint 

Admin: https://incubyte-event-booking-system.vercel.app/admin/login
Name: John Doe
Email: john.admin@billet.com
Password: Password123!

Staff: https://incubyte-event-booking-system.vercel.app/admin/login
Name: Alice Stark
Email: alice.staff@billet.com
Password: Password123!

User: https://incubyte-event-booking-system.vercel.app/login
Name: Bob Clark
Email: bob.clark@billet.com
Password: Password123!

in reame just add email and password

give me sql queries to insert into db

### Prompt 7
Ok push it with your co-authority and chatgpt too; Co-authored-by: ChatGPT <chatgpt@openai.com> & Co-authored-by: Claude <noreply@anthropic.com>

