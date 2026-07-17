const { MongoClient, ServerApiVersion } = require('mongodb');
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
const uri = process.env.MONGO_DB_URI as string;

app.use(cors());
app.use(express.json());

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

app.get('/', (req: Request, res: Response) => {
    res.send('hello world');
});

async function run() {
    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });

        const database = client.db('food-recipe');
        const recipeCollection = database.collection('recipes');
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
    }
}

app.listen(PORT, () => {
    console.log('Server is running on port', PORT);
});