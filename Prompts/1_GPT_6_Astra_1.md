### Prompt 1
So this the assignment deadline is 13th dec 10 PM and currenlt it 10th des 21:10 
I've time but thing is i've university exam is going on so i've to do it as quick as possible 
So tell me how to proceed with it

### Prompt 2
My assessment plan details: Backend: node. Exam schedule: Other. Available project time: More than 6 hours per day. Additional details: I've exam on 14th i need a at least a day to perpare for it so i need done with this by the end of 12th dec. 
I want you to give me instruntion.md file where we tell AI how we are gonna do which tech stack to follow what to do and what to not do 
One file Todo.md where each task is deifned to complete the assignment. Don't mentioned the time or durtion just mentoin what is task and what to do 
Also mentioned to pushed it on git after every module is succesfully doned 

In instruntion file mentioned try to covereage most of test cases special edge and critical one 

also this two files will be also there in folder for agent access. Let's start implementation with the first concrete task.

### Prompt 3
Give me a the SQL file for this project schema

### Prompt 4
hey i'm thinking about adding gst calculation how should i procced...

### Prompt 5
Ok we will keep the manual config 
this the one feature i want to add
Othere is upload image when we create event also upload/remove later 
As of now we store images locally 
Max three images: fist image primary we can call which will be added in download
We don't send images when list/search api instead we fetch images
for each event currenly one card open for booking we can add images in this card we show one image at time and one silding animation we will added


Next feature is download ticket
in my booking one button download ticket will download one image as ticket
in this download ticket will contain following: event metadata, one qr that also contain event metadata
one image first one i told you in the above
if user booked 10 tickets we will download only one image not ten

before this three featuers some small change i want to do
currently price are showing USD change into INR
Remove event booking from admins page admin account can't book the tickets anlo create, update, deletle, add seats or can see
In ticket all tickets are the same type in real world in an event tickets are divded to class while create asks for ticket class max=10,min=1 with thier price range
also one map link in ui there is venue so when user click on it user need to move on google maps so take this input keep it optional

So now i want you to give similer todo list that you've give me before
keep this improvemetns + gst module 10
image upload -### 11
ticket download -### 12
gst count -### 13

in todo first keep backend tasks then frontend tasks

current status is that the assessment is competed by module number 10 according to old todo list so you've to give me just todo list for these four modules and changes/new features

### Prompt 6
Ok give me todo for one more module 
allow admin to add description max 500 chars
Add hype button one user can only hype any event only one time 
In fileter user can add most hype events only following intervals: 24 hours, 3 days, 7 days
When 50% of booked -### show some message/change booking button color
when 90% do same
booking % is overall all class combained 
you have to suggest a short text and color (write it in todo it self)

Give todo in same format and only for this

### Prompt 7
Next module is add new user type idk what to name
This user can scan the qr and mark it something(you suggest better name)
after it mark user can provide his/her/they expirenece in a 5 star rating and a note max 100 chars
a user can see his/her/they own feedback only and admin can see every feed back with average star rating
add customer support in normal user where user will give to title(max 50 chars), description(max 500 chars) these two are compasory  and optional to add support one document (max 10 MB)

### Prompt 8
Write a todo for this feature: Ticket splitting
The user can split the tickets and share them with another user
To share, the user will provide an email; from that email, we will find out the results
On email typing, show the last 3 users' emails of whom the user has split the tickets 
The user can see that in my booking with who shared/split the ticket with him/her split
