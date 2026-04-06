const sqlite3=require("sqlite3")
const {open}=require("sqlite")
const path=require("path")
const dbpath=path.join(__dirname,"finance.db")
let db=null
const initializeDBConnection=async ()=>{
    db=await open({filename:dbpath,driver:sqlite3.Database})
    return db
}
module.exports=initializeDBConnection