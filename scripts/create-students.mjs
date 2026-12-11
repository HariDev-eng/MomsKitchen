  
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !secretKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in environment."
  );
}

// This client must only be used in this private Node.js script.
const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const students = [
  { name: "Harish", username: "harish", email: "student01@ammas-kitchen.invalid" },
  { name: "Ismayil", username: "ismayil", email: "student02@ammas-kitchen.invalid" },
  { name: "Bharath Raj", username: "bharath_raj", email: "student03@ammas-kitchen.invalid" },
  { name: "Bharani", username: "bharani", email: "student04@ammas-kitchen.invalid" },
  { name: "Kowsik", username: "kowsik", email: "student05@ammas-kitchen.invalid" },
  { name: "Lokesh", username: "lokesh", email: "student06@ammas-kitchen.invalid" },
  { name: "Bharath", username: "bharath2", email: "student07@ammas-kitchen.invalid" },
  { name: "Gowtham", username: "gowtham", email: "student08@ammas-kitchen.invalid" },
  { name: "Nithish", username: "nithish", email: "student09@ammas-kitchen.invalid" },
  { name: "Jubair", username: "jubair", email: "student10@ammas-kitchen.invalid" },
  { name: "Abishek", username: "abishek", email: "student11@ammas-kitchen.invalid" },
  { name: "Stebin", username: "stebin", email: "student12@ammas-kitchen.invalid" },
  { name: "Kins", username: "kins", email: "student13@ammas-kitchen.invalid" },
];

const temporaryPassword = "123456";

for (const student of students) {
  console.log(`Creating ${student.name} (${student.username})...`);

  // Create the Supabase Auth user.
  const { data, error } = await supabase.auth.admin.createUser({
    email: student.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: {
      full_name: student.name,
    },
  });

  if (error) {
    console.error(`FAILED: ${student.name}: ${error.message}`);
    continue;
  }

  // The existing database trigger creates the profile.
  // Assign the username and confirm the student role.
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      username: student.username,
      full_name: student.name,
      role: "student",
    })
    .eq("id", data.user.id);

  if (profileError) {
    console.error(
      `ACCOUNT CREATED, BUT PROFILE UPDATE FAILED for ${student.name}:`,
      profileError.message
    );
    continue;
  }

  console.log(`SUCCESS: ${student.name} → ${student.username}`);
}

console.log("\nStudent account creation finished.");
