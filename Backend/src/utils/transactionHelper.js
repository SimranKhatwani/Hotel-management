import mongoose from 'mongoose';

function isStandaloneTransactionError(err) {
  const msg = err?.message || '';
  return (
    err?.code === 20 ||
    err?.code === 303 ||
    err?.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set') ||
    msg.includes('Sessions are not supported') ||
    msg.includes('does not support retryable writes')
  );
}

/**
 * Executes an async operation inside a Mongoose multi-document transaction when supported
 * (MongoDB Atlas / replica sets), gracefully falling back on standalone dev instances.
 */
export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (isStandaloneTransactionError(err)) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export function sessionOpts(session) {
  return session ? { session } : {};
}
