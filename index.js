const express = require('express');
const cors = require('cors');
const { ObjectId } = require('mongodb');
require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');
const admin = require("firebase-admin");
const jwt = require('jsonwebtoken');
const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString('utf8')
const serviceAccount = JSON.parse(decoded);

const port = process.env.PORT || 3000;
const app = express();

// middleware 

app.use(cors());
app.use(express.json())




admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});


const verifiedToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: 'unauthorize access' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.decoded = decoded
    next()
  } catch (error) {
    return res.status(403).send({ message: 'forbidden access' })
  }

}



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

    // await client.connect();

    const VolunteersCollection = client.db("Volunteers_Data").collection("Volunteers_Post");
    const VolunteerRequestsCollection = client.db("Volunteers_Data").collection("Volunteers_request");

    //  get all volunteers need data  public
    app.get('/volunteers', async (req, res) => {
      try {
        const { search, deadline, title } = req.query;

        const query = {};
        if (search) {
          query.postTitle = { $regex: search, $options: "i" };
        }

        // Support multi-sort
        const sortOption = {};
        if (deadline === "latest") sortOption.deadline = -1;
        else if (deadline === "oldest") sortOption.deadline = 1;

        if (title === "az") sortOption.postTitle = 1;
        else if (title === "za") sortOption.postTitle = -1;

        const result = await VolunteersCollection.find(query).sort(sortOption).toArray();
        res.status(200).send(result);
      } catch (error) {
        console.error("Error fetching volunteers:", error);
        res.status(500).send({ message: "Server Error" });
      }
    });


    // Protected: user-specific posts, requires toke
    app.get('/volunteers/user', verifiedToken, async (req, res) => {
      try {
        const { email } = req.query;
        console.log(email)
        if (req.decoded.email !== email) {
          return res.status(403).send({ message: 'Forbidden access' });
        }

        const query = { organizerEmail: email };

        const result = await VolunteersCollection.find(query).sort({ deadline: 1 }).toArray();
        res.status(200).send(result);
      } catch (error) {
        res.status(500).send({ message: 'Server Error' });
      }
    });

    // get single data 

    app.get('/volunteersDetails/:id', verifiedToken, async (req, res) => {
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
    app.patch('/volunteers/:id/decrement', verifiedToken, async (req, res) => {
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
    app.put("/volunteers/:id", verifiedToken, async (req, res) => {
      const id = req.params.id;
      const updateData = req.body;
      const requesterEmail = req.decoded.email;
      console.log(updateData.organizerEmail);
      //   Ensure organizerEmail exists in the updateData
      if (!updateData.organizerEmail) {
        return res.status(400).send({ message: "Organizer email is required." });
      }

      // Compare organizerEmail from request body with email from token
      if (updateData.organizerEmail !== requesterEmail) {
        return res.status(403).send({ message: "Forbidden: Email mismatch." });
      }
      const result = await VolunteersCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updateData }
      );
      res.send(result);
    });

    // post volunteer  data to database 
    app.post('/volunteers', verifiedToken, async (req, res) => {
      try {
        const volunteer = req.body;
        console.log(volunteer)
        const result = await VolunteersCollection.insertOne(volunteer)
        res.status(200).send(result)
      } catch (error) {
        console.error('Error posting data to database:', error);
        res.status(500).send({ message: 'Server Error' });
      }
    })
    // delete volunteer data to database 
    app.delete("/volunteers/:id", verifiedToken, async (req, res) => {
      const id = req.params.id;
      const result = await VolunteersCollection.deleteOne({
        _id: new ObjectId(id),
      });

      res.send(result);
    });
    // volunteer requested

    app.post('/volunteerRequests', verifiedToken, async (req, res) => {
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
    app.get('/volunteerRequests', verifiedToken, async (req, res) => {
      try {
        const email = req.query.email;
        if (req.decoded.email !== email) {
          return res.status(403).send({ message: 'Forbidden access' });
        }
        const query = {};
        if (email) {
          query.volunteerEmail = email;
        }
        const result = await VolunteerRequestsCollection
          .find(query)
          .toArray();
        res.status(200).send(result)
      } catch (error) {
        console.error('Error fetching posts:', error);
        res.status(500).send({ message: 'Server Error' });
      }
    })
    // delete volunteer requested data from database 
    app.delete("/volunteersRequests/:id", verifiedToken, async (req, res) => {
      const id = req.params.id;
      const result = await VolunteerRequestsCollection.deleteOne({
        _id: new ObjectId(id),
      });

      res.send(result);
    });

    // stats 
    // Global + User-specific Stats
    app.get('/stats', async (req, res) => {
      try {
        const email = req.query.email;


        // ===== All Posts Stats =====
        const allPostsCount = await VolunteersCollection.countDocuments();
        const allVolunteersNeededData = await VolunteersCollection.aggregate([
          { $group: { _id: null, total: { $sum: "$volunteersNeeded" } } }
        ]).toArray();
        const allVolunteersNeeded = allVolunteersNeededData[0]?.total || 0;

        // Total requests across all posts
        const allRequestsCount = await VolunteerRequestsCollection.countDocuments();

        // ===== My Posts Stats =====
        const myPostsCount = await VolunteersCollection.countDocuments({ organizerEmail: email });

        const myVolunteersNeededData = await VolunteersCollection.aggregate([
          { $match: { organizerEmail: email } },
          { $group: { _id: null, total: { $sum: "$volunteersNeeded" } } }
        ]).toArray();
        const myVolunteersNeeded = myVolunteersNeededData[0]?.total || 0;

        // Requests received on my posts
        const myRequestsReceivedCount = await VolunteerRequestsCollection.countDocuments({ organizerEmail: email });

        // ===== My Requests Sent =====
        const myRequestsSentCount = await VolunteerRequestsCollection.countDocuments({ volunteerEmail: email });

        res.status(200).send({
          allData: {
            totalPosts: allPostsCount,
            totalVolunteersNeeded: allVolunteersNeeded,
            totalRequests: allRequestsCount
          },
          myData: {
            totalPosts: myPostsCount,
            totalVolunteersNeeded: myVolunteersNeeded,
            totalRequestsReceived: myRequestsReceivedCount,
            totalRequestsSent: myRequestsSentCount
          }
        });

      } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).send({ message: 'Server Error' });
      }
    });




    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");

  } catch (error) {
    // Ensures that the client will close when you finish/error
    console.error("Connection Failed", error)
  }
}
run().catch(console.dir);


// default running 

app.get('/', (req, res) => {
  res.send('good neighbor server')
})

app.listen(port, () => {
  console.log(`Server is running by${port}`)
})