const express=require('express');
const cors=require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');

const port=process.env.PORT || 3000;
const app=express();

// middleware 

app.use(cors());
app.use(express.json())




const uri = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@cluster.dncgeig.mongodb.net/?retryWrites=true&w=majority&appName=Cluster`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
 
    await client.connect();
     const VolunteersCollection=client.db("Volunteers_Data").collection("Volunteers_Post");

    //  get all volunteers need data 
    app.get('/volunteers',async(req,res)=>{
        try {
            const email=req.query.email;
        const query={};
        if(email){
          query.organizerEmail=email;
        }
        const result=await VolunteersCollection
        .find(query)
        .sort({ deadline: 1 })
        .toArray();
        res.status(200).send(result)
        } catch (error) {
            console.error('Error fetching posts:', error);
            res.status(500).send({ message: 'Server Error' });  
        }
    })
    // post volunteer data to database 
    app.post('/volunteers',async(req,res)=>{
        try {
            const volunteer=req.body;
            console.log(volunteer)
            const result=await VolunteersCollection.insertOne(volunteer)
            res.status(200).send(result)
        } catch (error) {
            console.error('Error posting data to database:', error);
            res.status(500).send({ message: 'Server Error' });  
        }
    })

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");

  } catch(error) {
    // Ensures that the client will close when you finish/error
    console.error("Connection Failed",error)
  }
}
run().catch(console.dir);


// default running 

app.get('/',(req,res)=>{
    res.send('good neighbor server')
})

app.listen(port,()=>{
    console.log(`Server is running by${port}`)
})