import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { Land } from '../models/Land.js';
import { CropRegistration } from '../models/CropRegistration.js';
import { FarmerProfile } from '../models/FarmerProfile.js';
import { User } from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  await mongoose.connect(process.env.MONGODB_URI, {
    ...(process.env.MONGODB_DB_NAME ? { dbName: process.env.MONGODB_DB_NAME } : {}),
  });

  const lands = await Land.find({ overallVerificationStatus: 'VERIFIED' }).populate({
    path: 'farmerId',
    populate: { path: 'userId' }
  });

  console.log(`Found ${lands.length} verified lands:`);
  for (const l of lands) {
    console.log({
      landId: l.landId,
      survey: l.surveyNumber,
      farmerProfileId: l.farmerId?._id,
      farmerCode: l.farmerId?.farmerId,
      farmerName: l.farmerId?.userId?.name,
      farmerPhone: l.farmerId?.userId?.phone,
      farmerEmail: l.farmerId?.userId?.email
    });
    const crops = await CropRegistration.find({
      $or: [{ landId: l._id }, { farmerId: l.farmerId?._id, surveyNumber: l.surveyNumber }]
    });
    console.log('Crops:', crops.map(c => ({ name: c.cropName, area: c.cultivatedArea, regId: c.registrationId, status: c.status })));
  }

  await mongoose.disconnect();
}

main().catch(console.error);
