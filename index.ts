import { MongoClient, ObjectId, ServerApiVersion } from "mongodb";
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
const uri = process.env.MONGO_DB_URI as string;

const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:3000',
    'http://localhost:3000',
    'https://chef-mind-theta.vercel.app',
];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Postman)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        callback(new Error(`CORS policy: origin ${origin} not allowed`));
    },
    credentials: true,
}));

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
        console.log('Connected to MongoDB');
    } catch (err) {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    }
}

run();

const database = client.db('food-recipe');
const recipeCollection = database.collection('recipes');
const savedRecipeCollection = database.collection('savedRecipes');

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
    const search = req.query.search?.toString() || "";
    const category = req.query.category?.toString() || "";
    const cuisine = req.query.cuisine?.toString() || "";
    const difficulty = req.query.difficulty?.toString() || "";
    const sort = req.query.sort?.toString() || "latest";
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (search) {
        query.title = {
            $regex: search,
            $options: "i",
        };
    }
    if (category) {
        query.category = category;
    }
    if (cuisine) {
        query.cuisine = cuisine;
    }
    if (difficulty) {
        query.difficulty = difficulty;
    }

    let sortOption: any = {};

    if (sort === "titleAsc") {
        sortOption = { title: 1 };
    }
    else if (sort === "titleDsc") {
        sortOption = { title: -1 };
    }
    else if (sort === "oldest") {
        sortOption = { createdAt: 1 };
    }
    else {
        sortOption = { createdAt: -1 };
    }

    const totalRecipies = await recipeCollection.countDocuments(query);
    const recipes = await recipeCollection
        .find(query)
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .toArray();
    res.send({
        success: true,
        currentPage: page,
        totalPages: Math.ceil(totalRecipies / limit),
        totalRecipies,
        recipes,
    })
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


// data fetch form mealdb

app.get('/seed', async (req: Request, res: Response) => {
    const response = await fetch('https://www.themealdb.com/api/json/v1/1/search.php?s=');
    const data = await response.json();
    const recipes = data.meals.map((meal: any) => {
        // ingreadients Array

        const ingredients: string[] = [];
        for (let i = 1; i <= 20; i++) {
            const ingredient = meal[`strIngredient${i}`];
            if (ingredient && ingredient.trim() !== "") {
                ingredients.push(ingredient);
            }
        }
        // instruction array
        const instructions = meal.strInstructions
            .split(".")
            .map((step: string) => step.trim())
            .filter((step: string) => step !== "");

        return {
            title: meal.strMeal,
            image: meal.strMealThumb,
            category: meal.strCategory,
            cuisine: meal.strArea,
            description: meal.strInstructions,
            ingredients,
            instructions,
            difficulty: "Medium",
            cookingTime: 30,
            servings: 4,
            featured: false,
            tags: [],
            createdAt: new Date(),
            updatedAt: new Date(),
        }
    })
    const result = await recipeCollection.insertMany(recipes);
    res.send(result);
})

// saved Recipes 

app.post('/saved-recipes', async (req: Request, res: Response) => {
    const savedRecipes = {
        recipeId: req.body.recipeId,
        userEmail: req.body.userEmail,
        savedAt: new Date(),
    };

    const alreadySaved = await savedRecipeCollection.findOne({
        recipeId: savedRecipes.recipeId,
        userEmail: savedRecipes.userEmail,
    });
    if (alreadySaved) {
        return res.status(400).send({
            success: false,
            message: "Recipe already saved"
        })
    }

    const result = await savedRecipeCollection.insertOne(savedRecipes);
    res.send({
        success: true,
        message: "Recipe saved successfully",
        result,
    })
})

app.get('/saved-recipes', async (req: Request, res: Response) => {
    const email = req.query.email?.toString();

    const savedRecipe = await savedRecipeCollection.aggregate([
        {
            $match: {
                userEmail: email,
            },
        },
        {
            $addFields: {
                recipeObjectId: { $toObjectId: "$recipeId" }
            }
        },
        {
            $lookup: {
                from: "recipes",
                localField: "recipeObjectId",
                foreignField: "_id",
                as: "recipe",
            },
        },
        {
            $unwind: "$recipe",
        },
    ]).toArray();
    res.send(savedRecipe)
})

app.delete("/saved-recipes/:id", async (req: Request, res: Response) => {
    const id = req.params.id;
    const result = await savedRecipeCollection.deleteOne({ _id: new ObjectId(id) });
    res.send(result)
})

app.listen(PORT, () => {
    console.log('Server is running on port', PORT);
});

export default app;