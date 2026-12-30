import { eventModel } from "../models/Event.js";



export const getAllEvents = async (req, res) => {
  try {
    const { search, category, location } = req.query;
    const filters = {};

    if (category) {
      filters.category = category;
    }
    if (location) {
      filters.location = location;
    }
    if (search?.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.title = { $regex: safe, $options: "i" };
    }

    const events = await eventModel.find(filters);

    res.json(events);
  } catch (error) {
    console.error("GET EVENTS ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getEventById = async (req, res) => {
  try {
    const event = await eventModel.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }
    res.json(event);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      date,
      location,
      category,
      totalSeats,
      availableSeats,
      price,
      imageUrl,
    } = req.body;
    const event = new eventModel({
      title,
      description,
      date,
      location,
      category,
      totalSeats,
      availableSeats,
      price,
      imageUrl,
      createdBy: req.user._id,
    });
    await event.save();
    res.status(201).json(event);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateEvent = async (req, res) => {
  console.log("Update event hit with ID:", req.params.id);

  try {
    console.log("Params:", req.params);
    console.log("Body:", req.body);

    const {
      title,
      description,
      date,
      location,
      category,
      totalSeats,
      availableSeats,
      price,
      imageUrl,
    } = req.body;

    const event = await eventModel.findByIdAndUpdate(
      req.params.id,
      {
        title,
        description,
        date,
        location,
        category,
        totalSeats,
        availableSeats,
        price,
        imageUrl,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    res.status(200).json({
      message: "Event updated successfully",
      event,
    });
  } catch (error) {
    console.error("UPDATE ERROR:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const event = await eventModel.findByIdAndDelete(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }
    res.json({ message: "Event deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
