import { eventModel } from "../models/Event.js";
import { bookingModel } from "../models/Booking.js";
import { userModel } from "../models/User.js";
import { otpModel } from "../models/Otp.js";
import { sendOTPEmail, sendBookingEmail } from "../utils/email.js";

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const sendBookingOTP = async (req, res) => {
  try {
    const otp = generateOTP();
    await otpModel.findOneAndDelete({
      userId: req.user._id,
      action: "event_booking",
    });
    await otpModel.create({
      userId: req.user._id,
      otp,
      email: req.user.email,
      action: "event_booking",
    });
    await sendOTPEmail(req.user.email, otp, "event_booking");
    res.json({ message: "OTP sent to email" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
export const getAllBookings = async (req, res) => {
  try {
    const bookings = await bookingModel
      .find()
      .populate("userId", "name email")
      .populate("eventId", "title availableSeats totalSeats");
    res.json(bookings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

export const bookEvent = async (req, res) => {
  console.log("bookEvent hit"); // 👈 add this
  console.log("params:", req.params); // 👈 add this
  console.log("body:", req.body); // 👈 add this
  try {
    const { otp } = req.body;
    const { eventId } = req.params;

    const otpRecord = await otpModel.findOne({
      userId: req.user._id,
      otp,
      action: "event_booking",
    });
    console.log("OTP record:", otpRecord); // 👈 add this
    console.log("Looking for:", {
      userId: req.user._id,
      otp,
      action: "event_booking",
    }); // 👈 add this

    if (!otpRecord) return res.status(400).json({ message: "Invalid OTP" });

    const event = await eventModel.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if (event.availableSeats <= 0)
      return res.status(400).json({ message: "No seats available" });

    const existingBooking = await bookingModel.findOne({
      userId: req.user._id,
      eventId,
    });
    if (existingBooking)
      return res
        .status(400)
        .json({ message: "You have already booked this event" });

    const booking = await new bookingModel({
      userId: req.user._id,
      eventId,
      status: "pending",
      paymentStatus: "unpaid",
      amount: event.price,
    }).save();

    await otpModel.deleteMany({
      userId: req.user._id,
      action: "event_booking",
    });
    res.status(201).json({
      message: "Booking created, please proceed to payment",
      bookingId: booking._id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

import mongoose from "mongoose";

class BookingError extends Error {}

export const confirmBooking = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    if (paymentStatus !== "paid" && paymentStatus !== "unpaid")
      return res.status(400).json({ message: "Invalid payment status" });

    let booking;
    await mongoose.connection.transaction(async (session) => {
      booking = await bookingModel.findOneAndUpdate(
        { _id: req.params.id, status: { $nin: ["confirmed", "cancelled"] } },
        { $set: { status: "confirmed", paymentStatus } },
        { new: true, session }
      );
      if (!booking)
        throw new BookingError("Booking not found or already processed");

      const seat = await eventModel.updateOne(
        { _id: booking.eventId, availableSeats: { $gt: 0 } },
        { $inc: { availableSeats: -1 } },
        { session }
      );
      if (seat.modifiedCount === 0)
        throw new BookingError("No seats available");
    });

    // The booking is saved now, so an email failure shouldn't report an error
    try {
      await booking.populate(["userId", "eventId"]);
      await sendBookingEmail(
        booking.userId.email,
        booking.userId.name,
        booking.eventId.title
      );
    } catch (emailErr) {
      console.error("Confirmation email failed:", emailErr);
    }

    res.json({ message: "Booking confirmed" });
  } catch (err) {
    if (err instanceof BookingError)
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMyBookings = async (req, res) => {
  try {
    const bookings = await bookingModel
      .find({ userId: req.user._id })
      .populate("eventId");
    res.json(bookings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

export const cancelBooking = async (req, res) => {
  try {
    const booking = await bookingModel.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    const isOwner = String(booking.userId) === String(req.user._id);
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin)
      return res.status(403).json({ message: "Not allowed" });
  
    if (booking.status === "cancelled")
      return res.status(400).json({ message: "Booking already cancelled" });

    const deleted = await bookingModel.findOneAndDelete({ _id: booking._id });
    if (!deleted) return res.status(404).json({ message: "Booking not found" });
   
    if (deleted.status === "confirmed") {
      await eventModel.updateOne(
        { _id: deleted.eventId },
        { $inc: { availableSeats: 1 } }
      );
    }
    res.json({ message: "Booking cancelled" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
