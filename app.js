// UrbanMove Taxi - CA2
// Menu to use the TaxiBooking smart contract on a local Ganache blockchain

const fs = require("fs");
const readline = require("readline/promises");
const solc = require("solc");
const ganache = require("ganache");
const { ethers } = require("ethers");

const STATUS = ["free", "booked", "accepted", "completed", "paid", "cancelled"];
const input = readline.createInterface({ input: process.stdin, output: process.stdout });

let provider, taxi, accounts, names;

// compile TaxiBooking.sol
function compile() {
  const code = fs.readFileSync(__dirname + "/TaxiBooking.sol", "utf8");
  const settings = {
    language: "Solidity",
    sources: { "TaxiBooking.sol": { content: code } },
    settings: { outputSelection: { "*": { "*": ["abi", "evm.bytecode"] } } },
  };
  const result = JSON.parse(solc.compile(JSON.stringify(settings)));
  return result.contracts["TaxiBooking.sol"].TaxiBooking;
}

// start Ganache and deploy the contract
async function start() {
  provider = new ethers.BrowserProvider(
    ganache.provider({
      logging: { quiet: true },
      chain: { vmErrorsOnRPCResponse: true },
      miner: { instamine: "strict" },
    })
  );
  provider.pollingInterval = 250; // check for new blocks often
  accounts = [];
  for (let i = 0; i < 4; i++) accounts.push(await provider.getSigner(i));
  names = ["Owner", "Passenger", "Driver", "Stranger"];

  const contract = compile();
  const factory = new ethers.ContractFactory(contract.abi, contract.evm.bytecode.object, accounts[0]);
  taxi = await factory.deploy();
  await taxi.waitForDeployment();
  console.log("\nTaxiBooking deployed at " + taxi.target);
}

async function balance(address) {
  const wei = await provider.send("eth_getBalance", [address, "latest"]);
  return Number(ethers.formatEther(wei)).toFixed(4) + " ETH";
}

// send a transaction and show OK or the error
async function send(text, func) {
  try {
    const tx = await func();
    await tx.wait();
    console.log("OK    " + text);
  } catch (err) {
    const error = err.error || (err.info && err.info.error) || err;
    console.log("ERROR " + text + '  ->  "' + error.message.split("revert ").pop() + '"');
  }
}

// ask which account is calling the function
async function chooseAccount(defaultNumber) {
  console.log("Who is calling?  1 Owner  2 Passenger  3 Driver  4 Stranger");
  const answer = await input.question("Account [" + defaultNumber + "]: ");
  const n = Number(answer || defaultNumber);
  if (n < 1 || n > 4 || isNaN(n)) return defaultNumber - 1;
  return n - 1;
}

async function showRide() {
  console.log("\n--- Ride ---");
  console.log("status:    " + (await taxi.status()) + " (" + STATUS[await taxi.status()] + ")");
  console.log("passenger: " + (await taxi.passenger()));
  console.log("driver:    " + (await taxi.driver()));
  console.log("fare:      " + ethers.formatEther(await taxi.fare()) + " ETH");
  console.log("\n--- Balances ---");
  console.log("contract:  " + (await balance(taxi.target)));
  for (let i = 0; i < 4; i++) {
    console.log(names[i].padEnd(10) + " " + (await balance(accounts[i].address)));
  }
}

async function main() {
  console.log("Starting Ganache and deploying TaxiBooking...");
  await start();
  const trip = ethers.id("Dublin Airport -> O'Connell St"); // hash of the trip

  while (true) {
    console.log("\n========= UrbanMove Taxi =========");
    console.log("1. Register driver");
    console.log("2. Book ride");
    console.log("3. Accept ride");
    console.log("4. Complete ride");
    console.log("5. Confirm and pay");
    console.log("6. Cancel ride");
    console.log("7. Show ride and balances");
    console.log("0. Exit");
    const option = await input.question("Choose an option: ");

    if (option == "1") {
      const who = await chooseAccount(1);
      await send("registerDriver(Driver) by " + names[who], () =>
        taxi.connect(accounts[who]).registerDriver(accounts[2].address));
    } else if (option == "2") {
      const who = await chooseAccount(2);
      const fare = await input.question("Fare in ETH [0.05]: ");
      await send("bookRide " + (fare || "0.05") + " ETH by " + names[who], () =>
        taxi.connect(accounts[who]).bookRide(trip, { value: ethers.parseEther(fare || "0.05") }));
    } else if (option == "3") {
      const who = await chooseAccount(3);
      await send("acceptRide() by " + names[who], () => taxi.connect(accounts[who]).acceptRide());
    } else if (option == "4") {
      const who = await chooseAccount(3);
      await send("completeRide() by " + names[who], () => taxi.connect(accounts[who]).completeRide());
    } else if (option == "5") {
      const who = await chooseAccount(2);
      await send("confirmAndPay() by " + names[who], () => taxi.connect(accounts[who]).confirmAndPay());
    } else if (option == "6") {
      const who = await chooseAccount(2);
      await send("cancelRide() by " + names[who], () => taxi.connect(accounts[who]).cancelRide());
    } else if (option == "7") {
      await showRide();
    } else if (option == "0") {
      console.log("Bye!");
      input.close();
      process.exit(0);
    } else {
      console.log("Invalid option");
    }
  }
}

main();
