import cookieParser from "cookie-parser";
import express from "express"
import helmet from "helmet"
import cors from "cors"
import connectDB from "./src/config/mongoDB.config.js";
import { configDotenv } from "./src/config/dotenv.config.js";
import adminRouter from "./src/routes/admin.routes.js";




const app = express()

configDotenv()

app.use(helmet());
app.use(cookieParser())
app.use(express.json())
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use("/api/v1/admin/auth", adminRouter);

app.listen(process.env.PORT,()=>{
    connectDB()
    console.log("Server is Running")
})
