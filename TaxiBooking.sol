// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

// CA2 - UrbanMove taxi booking and payment
// The passenger pays when booking, the money stays in the contract
// and goes to the driver when the passenger confirms the trip.

contract TaxiBooking {

    address public owner;
    mapping(address => bool) public drivers;

    // the current ride
    address public passenger;
    address public driver;
    uint public fare;
    bytes32 public journeyHash; // only a hash of the trip (GDPR)

    // 0 = free, 1 = booked, 2 = accepted,
    // 3 = completed, 4 = paid, 5 = cancelled
    uint public status;

    event RideBooked(address passenger, uint fare);
    event FarePaid(address driver, uint fare);

    constructor() {
        owner = msg.sender;
    }

    function registerDriver(address _driver) public {
        require(msg.sender == owner, "Only owner can add drivers");
        drivers[_driver] = true;
    }

    function bookRide(bytes32 _journeyHash) public payable {
        require(msg.value > 0, "You need to pay the fare");
        require(status == 0 || status >= 4, "Taxi is busy");
        passenger = msg.sender;
        fare = msg.value;
        journeyHash = _journeyHash;
        status = 1;
        emit RideBooked(passenger, fare);
    }

    function acceptRide() public {
        require(drivers[msg.sender] == true, "You are not a driver");
        require(status == 1, "No ride to accept");
        driver = msg.sender;
        status = 2;
    }

    function completeRide() public {
        require(msg.sender == driver, "Only the driver can do this");
        require(status == 2, "Ride not accepted");
        status = 3;
    }

    function confirmAndPay() public {
        require(msg.sender == passenger, "Only the passenger can pay");
        require(status == 3, "Ride not finished");
        status = 4;
        payable(driver).transfer(fare);
        emit FarePaid(driver, fare);
    }

    function cancelRide() public {
        require(msg.sender == passenger, "Only the passenger can cancel");
        require(status == 1, "Too late to cancel");
        status = 5;
        payable(passenger).transfer(fare);
    }
}
