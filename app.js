const initializeDBConnection=require("./db/db")
const express=require("express")
const app=express()
const bcrypt=require("bcrypt")
const jwt=require("jsonwebtoken")
app.use(express.json())
let db=null
const initializeDBAndServer=async ()=>{
    try{
        db=await initializeDBConnection()
        app.listen(3000,()=>{
        console.log("Server Started at port 3000")
        })
    }
    catch(e){
        console.log(e.message)
        process.exit(1)
    }
}
initializeDBAndServer()

// User login API 
app.post("/login/",async (request,response)=>{
    try{
        const {username, password}=request.body

        if (!username || !password) {
            return response.status(400).send("Username and password required")
        }

        const selectUserQuery=`SELECT * FROM users WHERE username=?;`
        const dbUser=await db.get(selectUserQuery,[username])
        if(dbUser===undefined){
            response.status(400)
            response.send("Invalid Username")
        }
        else{
            const isPasswordMatched=await bcrypt.compare(password,dbUser.password)
            if(isPasswordMatched===false){
                response.status(400)
                response.send("Invalid Password")
            }
            else{
                const payload={user_id:dbUser.id, role:dbUser.role}
                const jwtToken=jwt.sign(payload, "your-secret-key", { expiresIn: "1h" })
                response.send({jwtToken})
            }
        }
    }
    catch(e){
        response.status(500)
        response.send("Login Failed")
    }
})

//JWT Token Authentication-middleware
const AuthenticateToken=(request,response,next)=>{
    const authHeader=request.headers["authorization"]
    let jwtToken
    if(authHeader!==undefined){
        jwtToken=authHeader.split(" ")[1]
    }
    if(jwtToken===undefined){
        response.status(401)
        response.send("Invalid Access Token")
        return
    }
    else{
        jwt.verify(jwtToken, "your-secret-key", (error,payload)=>{
            if(error){
                response.status(401)
                response.send("Invalid Access Token")
                return
            }
            else{
                request.user=payload
                next()
            }
        })
    }
}

// User Role-based Acces Control-middleware
const AccesPermissions=(rolesAllowed)=>{
    return (request,response,next)=>{
        const userRole=request.user.role
        if(rolesAllowed.includes(userRole)){
            next()
        }
        else{
            response.status(403)
            response.send("Access Denied")
        }
    }
}

//Create user API
app.post("/users/",AuthenticateToken, AccesPermissions(["Admin"]), async (request,response)=>{
    try{
        const {username, email, role, password}=request.body
        const selectUserQuery=`SELECT * FROM users WHERE username=?;`
        const dbUser=await db.get(selectUserQuery,[username])
        if(dbUser!==undefined){
            response.status(400)
            response.send("Username Already exists")
        }
        else{
            const hashedPassword=await bcrypt.hash(password,10)
            const query=`INSERT INTO users (username,email,role,password)
            VALUES (?,?,?,?);`
            await db.run(query,[username,email,role,hashedPassword])
            response.send("User created Successfully")
        }
    }
    catch(e){
        response.status(500)
        response.send("Can not Create user!")
    }
})

//Get All the users list API
app.get("/users/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const query=`SELECT * FROM users;`
        const usersList=await db.all(query)
        response.send(usersList)
    }
    catch(e){
        response.status(500)
        response.send("Failed to Get User Details")
    }
})

// Add records API
app.post("/records/",AuthenticateToken,AccesPermissions(["Admin"]),async (request,response)=>{
    try{
        const {recordDetails}=request.body
        const { amount, type, category, date, note } = recordDetails
        // Input Validation
        if (!amount || !type || !category || !date) {
            response.status(400)
            response.send("All fields are required")
            return
        }

        if (type !== "income" && type !== "expense") {
            response.status(400)
            response.send("Type must be income or expense")
            return
        }

        if (isNaN(amount) || amount <= 0) {
            response.status(400)
            response.send("PLease Enter Valid Amount")
            return
        }
        const user_id = request.user.user_id
        const insertQuery = `
            INSERT INTO records (user_id, amount, type, category, date, note)
            VALUES (?, ?, ?, ?, ?, ?);`
        const result = await db.run(insertQuery, [
            user_id,
            amount,
            type,
            category,
            date,
            note
        ])
        response.send("Recorde Added Successfully")
    }
    catch(e){
        response.status(500)
        response.send("Failed to Create Record")
    }
})

// Get All the records of Logged in user
app.get('/records/',AuthenticateToken,AccesPermissions(["Admin","Analyst","viewer"]), async (request, response) => {
    try{
        const user_id = request.user.user_id
        const recordsQuery = `SELECT * FROM records WHERE user_id=? and is_deleted=0;`
        const userRecords = await db.all(recordsQuery,[user_id])
        response.send(userRecords)
    }
    catch(e){
        response.status(500)
        response.send("Failed to Fetch Records")
    }
})

//update Records API -logged user can update his records
app.put("/records/:id",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const { amount, type, category, date, note } = request.body
        const {id}=request.params
        const user_id = request.user.user_id
        const UserRecordIdQuery=await db.get(`SELECT user_id FROM records WHERE id=?`,[id])
        const UserRecordId=UserRecordIdQuery.user_id
        if(user_id!==UserRecordId){
            response.status(403)
            response.send("Access Denied")
            return
        }
        const updateQuery = `UPDATE records SET amount = ?, type = ?, category = ?, date = ?, note = ?
            WHERE id = ?;`
        await db.run(updateQuery,[amount, type, category, date, note, id])
        response.send("Record Updated Successfully")
    }
    catch(e){
        response.status(500)
        response.send("Failed to Update Record")
    }
    
})

//Soft Delete Records API-only admin has access to delete 
app.delete("/records/:id", AuthenticateToken, AccesPermissions(["Admin"]), async (request,response)=>{
    try{
        const {id}=request.params
        const user_id=request.user.user_id
        const selectRecordQuery=`SELECT * FROM records WHERE id=?;`
        const record=await db.get(selectRecordQuery,[id])
        if(!record){
            response.status(400)
            response.send("Record Not Found")
            return
        }
        if(record.is_deleted===1){
            response.status(400)
            response.send("Record has Already Deleted")
            return
        }
        const query=`UPDATE records SET is_deleted=1 WHERE id=?;`
        await db.run(query,[id])
        response.send("Record Deleted Softly...")
    }
    catch(e){
        response.status(500)
        response.send("Failed to Delete record")
    }
})

//Restore deleted Records
app.put("/records/restore/:id/",AuthenticateToken,AccesPermissions(["Admin"]),async (request,response)=>{
    try{
        const {id}=request.params
        const restoreQuery=`UPDATE records SET is_deleted=0 WHERE id=?;`
        await db.run(restoreQuery,[id])
        response.send("Record Restored Successfully")
    }
    catch(e){
        response.status(500)
        response.send("Failed to Restore Deleted Record")
    }
})

// Filtering records based on criteria such as date, category, or type
app.get("/records/filter/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]), async (request,response)=>{
    try{
        const {date, category, type}=request.query
        const user_id=request.user.user_id
        let paramsList=[user_id]
        let query=`SELECT * FROM records WHERE user_id=? and is_deleted=0`
        if(date){
            query+=` and date=?`
            paramsList.push(date)
        }
        if(category){
            query+=` and category=?`
            paramsList.push(category)
        }
        if (type){
            query+=` and type=?`
            paramsList.push(type)
        }
        const result=await db.all(query,paramsList)
        response.send(result)
    }
    catch(e){
        response.status(500)
        response.send("Failed Fetch Records")
    }
})

    //Dashboard Summary APIs

// total income report of the user
app.get("/records/income/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id
        const totalIncomeQuery=`SELECT SUM(amount) as totalIncome FROM records WHERE user_id=? and type='income' and is_deleted=0;`
        const result=await db.get(totalIncomeQuery,[user_id])
        response.send({TotalIncome:result.totalIncome || 0})
    }
    catch(e){
        response.status(500)
        response.send("Failed to load dashboard data")
    }
})

// total expenses report of the user
app.get("/records/expense/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id
        const totalexpenseQuery=`SELECT SUM(amount) as totalExpense FROM records WHERE user_id=? and type='expense' and is_deleted=0;`
        const result=await db.get(totalexpenseQuery,[user_id])
        response.send({TotalExpense:result.totalExpense || 0})
    }
    catch(e){
        response.status(500)
        response.send("Failed to load dashboard data")
    }
})

// Net Balance of user API
app.get("/records/balance/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id

        const totalIncomeQuery=`SELECT SUM(amount) as totalIncome FROM records WHERE user_id=? and type='income' and is_deleted=0;`
        const result1=await db.get(totalIncomeQuery,[user_id])
        const income=result1.totalIncome || 0

        const totalexpenseQuery=`SELECT SUM(amount) as totalExpense FROM records WHERE user_id=? and type='expense' and is_deleted=0;`
        const result2=await db.get(totalexpenseQuery,[user_id])
        const expense=result2.totalExpense || 0

        const balance=income-expense
        response.send({Balance:balance})
    }
    catch(e){
        response.status(500)
        response.send("Failed to load dashboard data")
    }
})

//category wise expenses of user
app.get("/records/category/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id
        const expensesQuery=`SELECT category, SUM(amount) as Expense FROM records WHERE user_id=? and type='expense' and is_deleted=0 GROUP BY category;`
        const result=await db.all(expensesQuery,[user_id])
        response.send(result)
    }
    catch(e){
        response.status(500)
        response.send("Failed to load dashboard data")
    }
})

// Recent Activities of user-includes deleted records also
app.get("/records/recent",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id
        const query=`SELECT * FROM records WHERE user_id=? and is_deleted=0 ORDER BY date desc LIMIT 10;`
        const result=await db.all(query,[user_id])
        response.send(result)
    }
    catch(e){
        response.status(500)
        response.send("Failed to load Recent dashboard data")
    }
})

//Monthly summary Analysis of user
app.get("/records/monthlyAnalysis/",AuthenticateToken,AccesPermissions(["Admin","Analyst"]),async (request,response)=>{
    try{
        const user_id=request.user.user_id

        const query=`SELECT 
                    strftime('%Y-%m', date) AS Month,
                    SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS totalIncome,
                    SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS totalExpense
                    FROM records
                    WHERE user_id = ?
                    AND is_deleted = 0
                    GROUP BY Month
                    ORDER BY Month DESC
                    LIMIT 6;`
        const result=await db.all(query,[user_id])
        response.send(result)
    }
    catch(e){
        response.status(500)
        response.send("Failed to load Monthly dashboard data")
    }
})