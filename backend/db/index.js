import mongoose from "mongoose";

const connectDB = async () => {
    try
    {
        const connectionInstance = await mongoose.connect(process.env.MONGODB_URI);
        console.log("Connected to MongoDB: ", connectionInstance.connection.host);
    }
    catch (error)
    {
        console.log("Error while connecting to the database", error);
        return false;
    }
}

export default connectDB;