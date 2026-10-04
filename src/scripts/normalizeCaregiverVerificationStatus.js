require("dotenv").config();
const { QueryTypes } = require("sequelize");
const sequelize = require("../config/database");

async function run() {
  try {
    await sequelize.authenticate();
    const columns = await sequelize.query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'caregivers'
         AND COLUMN_NAME = 'verificationStatus'`,
      { type: QueryTypes.SELECT },
    );
    if (!columns.length) {
      throw new Error("caregivers.verificationStatus does not exist");
    }

    // VARCHAR is an intentional bridge so both legacy and canonical enum values
    // can be normalized without MySQL truncating either representation.
    await sequelize.query(`
      ALTER TABLE caregivers
      MODIFY COLUMN verificationStatus VARCHAR(32) NULL DEFAULT 'pending'
    `);
    await sequelize.query(`
      UPDATE caregivers
      SET verificationStatus = CASE UPPER(COALESCE(verificationStatus, ''))
        WHEN 'APPROVED' THEN 'verified'
        WHEN 'VERIFIED' THEN 'verified'
        WHEN 'REJECTED' THEN 'rejected'
        WHEN 'PENDING' THEN 'pending'
        ELSE 'pending'
      END
    `);
    await sequelize.query(`
      ALTER TABLE caregivers
      MODIFY COLUMN verificationStatus
        ENUM('pending', 'verified', 'rejected')
        NOT NULL DEFAULT 'pending'
    `);

    const counts = await sequelize.query(
      `SELECT verificationStatus, COUNT(*) AS count
       FROM caregivers
       GROUP BY verificationStatus
       ORDER BY verificationStatus`,
      { type: QueryTypes.SELECT },
    );
    console.log("Caregiver verification status normalized successfully.");
    console.table(counts);
  } catch (error) {
    console.error("Caregiver verification normalization failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

run();
