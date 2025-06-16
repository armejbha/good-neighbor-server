const express=require('express');
const cors=require('cors');
const { ObjectId } = require('mongodb');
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
     const VolunteerRequestsCollection=client.db("Volunteers_Data").collection("Volunteers_request");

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
    // get single data 
    
    app.get('/volunteersDetails/:id', async (req, res) => {
      try {
        const id = req.params.id;
        console.log(id);
        // Validate ObjectId
        if (!ObjectId.isValid(id)) {
          return res.status(400).send({ message: 'Invalid ID format' });
        }
    
        const query = { _id: new ObjectId(id) };
        const volunteer = await VolunteersCollection.findOne(query);
    
        if (!volunteer) {
          return res.status(404).send({ message: 'Volunteer post not found' });
        }
    
        res.status(200).send(volunteer);
      } catch (error) {
        console.error('Error fetching volunteer post by ID:', error);
        res.status(500).send({ message: 'Server Error' });
      }
    });
    // updated volunteer count
    app.patch('/volunteers/:id/decrement', async (req, res) => {
  try {
    const id = req.params.id;

    const result = await VolunteersCollection.updateOne(
      { _id: new ObjectId(id) },
      { $inc: { volunteersNeeded: -1 } }
    );

    if (result.modifiedCount > 0) {
      res.status(200).send({ message: 'Volunteer count decremented' });
    } else {
      res.status(404).send({ message: 'Post not found or already full' });
    }
  } catch (error) {
    console.error('Error decrementing count:', error);
    res.status(500).send({ message: 'Server Error' });
  }
});
    // update single data 
    app.put("/volunteers/:id", async (req, res) => {
  const id = req.params.id;
  const updateData = req.body;
  const result = await VolunteersCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: updateData }
  );
  res.send(result);
});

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
    // delete volunteer data to database 
    app.delete("/volunteers/:id", async (req, res) => {
      const id = req.params.id;
      const result = await VolunteersCollection.deleteOne({
        _id: new ObjectId(id),
      });

      res.send(result);
    });
    // volunteer requested

    app.post('/volunteerRequests', async (req, res) => {
  try {
    const request = req.body;

    const result = await VolunteerRequestsCollection.insertOne(request);

    res.status(201).send(result);
  } catch (error) {
    console.error('Error creating volunteer request:', error);
    res.status(500).send({ message: 'Server Error' });
  }
});

    // get volunteer requested post 
    app.get('/volunteerRequests',async(req,res)=>{
        try {
        const email=req.query.email;
        const query={};
        if(email){
          query.volunteerEmail=email;
        }
        const result=await VolunteerRequestsCollection
        .find(query)
        .toArray();
        res.status(200).send(result)
        } catch (error) {
            console.error('Error fetching posts:', error);
            res.status(500).send({ message: 'Server Error' });  
        }
    })
    // delete volunteer requested data from database 
    app.delete("/volunteersRequests/:id", async (req, res) => {
      const id = req.params.id;
      const result = await VolunteerRequestsCollection.deleteOne({
        _id: new ObjectId(id),
      });

      res.send(result);
    });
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