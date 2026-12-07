'use strict';
const crypto = require('crypto');
const { getUser, transferBalance } = require('./economyService');
const { toNum } = require('../utils/format');
const userModel = require('../models/userModel');
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
function randomSuffix(){const bytes=crypto.randomBytes(5);let out='';for(let i=0;i<5;i++)out+=ALPHABET[bytes[i]%26];return out;}
function walletIdForUserId(userId,suffix){const raw=String(userId||'').trim();if(!/^\d+$/.test(raw))return null;const tail=String(suffix||'').toLowerCase();if(!/^[a-z]{5}$/.test(tail))return null;return `Bika${raw}${tail}`;}
function userIdFromWalletId(walletId){const value=String(walletId||'').trim();const m=/^Bika(\d+)([a-z]{5})$/i.exec(value);return m?m[1]:null;}
async function ensureWalletId(userId) {
  let user = await getUser(userId);
  while (user) {
    if (userIdFromWalletId(user.walletId) === String(user.userId)) return user.walletId;
    const walletId = walletIdForUserId(user.userId, randomSuffix());
    if (!walletId) throw new Error('WALLET_INVALID');
    // Match the old value so simultaneous first-time visits return the same wallet.
    const updated = await userModel.collection().updateOne(
      { _id: user._id, walletId: user.walletId ?? null },
      { $set: { walletId, updatedAt: new Date() } }
    );
    if (updated.matchedCount) return walletId;
    user = await getUser(userId);
  }
  throw new Error('USER_NOT_FOUND');
}
function maskWalletId(walletId){const v=String(walletId||'');return v.length<=8?'••••••••':`${v.slice(0,5)}••••••${v.slice(-3)}`;}
async function findWalletOwner(walletId) {
  const value = String(walletId || '').trim();
  const userId = userIdFromWalletId(value);
  if (!userId) throw new Error('WALLET_INVALID');
  const owner = await getUser(userId);
  if (!owner) throw new Error('WALLET_NOT_FOUND');
  if (String(owner.walletId || '').toLowerCase() !== value.toLowerCase()) throw new Error('WALLET_INVALID');
  return owner;
}
async function getWallet(userId){const u=await getUser(userId);if(!u)throw new Error('USER_NOT_FOUND');const walletId=await ensureWalletId(u.userId);const fresh=await getUser(u.userId);return {walletId,maskedWalletId:maskWalletId(walletId),balance:Number(fresh?.balance||0),userId:fresh.userId,firstName:fresh.firstName||null,lastName:fresh.lastName||null,username:fresh.username||null,photoUrl:fresh.photoUrl||null};}
async function lookupWallet(walletId){const u=await findWalletOwner(walletId);const canonical=await ensureWalletId(u.userId);return {walletId:canonical,userId:u.userId,firstName:u.firstName||null,lastName:u.lastName||null,username:u.username||null,photoUrl:u.photoUrl||null};}
function normalizeTransferNote(value){if(value==null)throw new Error('TRANSFER_NOTE_REQUIRED');if(typeof value!=='string'||value.length>400||Array.from(value).length>200||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(value))throw new Error('INVALID_TRANSFER_NOTE');const memo=value.replace(/\r\n?/g,'\n').trim();if(!memo||!memo.replace(/[\p{White_Space}\p{Default_Ignorable_Code_Point}]/gu,''))throw new Error('TRANSFER_NOTE_REQUIRED');return memo;}
async function transferByWallet(fromUserId,recipientWalletId,amount,note){const memo=normalizeTransferNote(note);const amt=toNum(amount);if(!Number.isSafeInteger(amt)||amt<=0)throw new Error('INVALID_TRANSFER_AMOUNT');const recipient=await findWalletOwner(recipientWalletId);const toUserId=String(recipient.userId);if(String(fromUserId)===toUserId)throw new Error('TRANSFER_SELF');const canonical=await ensureWalletId(toUserId);const senderWallet=await getWallet(fromUserId);await transferBalance(fromUserId,toUserId,amt,{source:'mini_wallet',recipientWalletId:canonical,senderWalletId:senderWallet.walletId,note:memo});const sender=await getUser(fromUserId);const recipientFresh=await getUser(toUserId);return {amount:amt,note:memo,walletId:canonical,senderWalletId:senderWallet.walletId,senderBalance:Number(sender?.balance||0),recipientUserId:toUserId,recipientFirstName:recipientFresh?.firstName||recipient?.firstName||null,recipientLastName:recipientFresh?.lastName||recipient?.lastName||null,recipientUsername:recipientFresh?.username||recipient?.username||null,transferredAt:new Date().toISOString()};}
module.exports={walletIdForUserId,userIdFromWalletId,maskWalletId,getWallet,lookupWallet,transferByWallet};
