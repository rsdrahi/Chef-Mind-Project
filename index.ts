import { MongoClient, ObjectId, ServerApiVersion } from "mongodb";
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
    console.log("run() started");
    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });

        const database = client.db('food-recipe');
        const recipeCollection = database.collection('recipes');

        app.post('/recipes', async (req: Request, res: Response) => {
            const recipe = {
                ...req.body,
                createdAt: new Date(),
                updatedAt: new Date(),
            }
            const result = await recipeCollection.insertOne(recipe);
            res.send(result);
        });

        app.get('/recipes', async (req: Request, res: Response) => {
            const recipes = await recipeCollection.find({}).toArray();
            res.send(recipes);
        });

        // featured
        app.get('/recipes/featured', async (req: Request, res: Response) => {
            const featured = await recipeCollection.find({ featured: true }).limit(4).toArray();
            res.send(featured);
        });

        app.get("/recipes/:id", async (req: Request, res: Response) => {
            const id = req.params.id;
            const recipe = await recipeCollection.findOne({ _id: new ObjectId(id) });
            res.send(recipe);
        })

        // update
        app.patch("/recipes/:id", async (req: Request, res: Response) => {
            const id = req.params.id;
            const recipe = {
                ...req.body,
                updatedAt: new Date(),
            }
            const result = await recipeCollection.updateOne({ _id: new ObjectId(id) }, { $set: recipe });
            res.send(result);
        })

        // delete
        app.delete("/recipes/:id", async (req: Request, res: Response) => {
            const id = req.params.id;
            const result = await recipeCollection.deleteOne({ _id: new ObjectId(id) });
            res.send(result);
        })


        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
    }
}

run().catch(console.dir);

app.listen(PORT, () => {
    console.log('Server is running on port', PORT);
});