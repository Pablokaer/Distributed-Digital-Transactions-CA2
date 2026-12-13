# UrbanMove Taxi - CA2: Python menu for TaxiBooking.sol on Ganache.  python app.py [0xRemixContractAddress]
import re, sys, solcx
from web3 import Web3

w3 = Web3(Web3.HTTPProvider("http://127.0.0.1:8545"))
acc, NAMES = w3.eth.accounts[:4], ["Owner", "Passenger", "Driver", "Stranger"]
solcx.install_solc("0.8.24")  # compiled like in Remix: 0.8.24, EVM paris
c = solcx.compile_files(["TaxiBooking.sol"], output_values=["abi", "bin"], solc_version="0.8.24", evm_version="paris")["TaxiBooking.sol:TaxiBooking"]
TRIP = Web3.keccak(text="Dublin Airport -> O'Connell St")  # only a hash of the trip (GDPR)
MENU = {"1": ("registerDriver", "Register driver", 0), "2": ("bookRide", "Book ride", 1), "3": ("acceptRide", "Accept ride", 2),
        "4": ("completeRide", "Complete ride", 2), "5": ("confirmAndPay", "Confirm and pay", 1), "6": ("cancelRide", "Cancel ride", 1)}
TESTS = ("registerDriver 0,bookRide 1 0.05,acceptRide 2,completeRide 2,confirmAndPay 1,bookRide 1 0.03,cancelRide 1,"  # ride, cancel
         "registerDriver 3,bookRide 1 0,acceptRide 2,bookRide 1 0.02,bookRide 3 0.02,acceptRide 3,confirmAndPay 1,acceptRide 2,"  # errors
         "cancelRide 1,completeRide 1,completeRide 2,confirmAndPay 3,confirmAndPay 1,confirmAndPay 1")

def deploy():
    tx = w3.eth.contract(abi=c["abi"], bytecode=c["bin"]).constructor().transact({"from": acc[0]})
    return w3.eth.contract(w3.eth.wait_for_transaction_receipt(tx).contractAddress, abi=c["abi"])

def send(taxi, name, who, eth="0"):
    who, args = int(who), {"registerDriver": [acc[2]], "bookRide": [TRIP]}.get(name, [])
    text = name + " by " + NAMES[who] + (" (" + eth + " ETH)" if name == "bookRide" else "")
    try:
        w3.eth.wait_for_transaction_receipt(getattr(taxi.functions, name)(*args).transact({"from": acc[who], "value": w3.to_wei(eth, "ether")}))
        print("OK   ", text)
    except Exception as e:
        print("ERROR", text, "->", re.split(r"revert(?:ed:)? ", str(e.args[0]))[-1])

def show(taxi):
    f, eth = taxi.functions, lambda a: "%.4f ETH" % w3.from_wei(w3.eth.get_balance(a), "ether")
    print("\n--- Ride ---\n  Status     " + ["free", "booked", "accepted", "completed", "paid", "cancelled"][f.status().call()])
    print("  Fare       %s ETH\n  Contract   %s\n--- Balances ---" % (w3.from_wei(f.fare().call(), "ether"), eth(taxi.address)))
    for n, a in zip(NAMES, acc): print("  " + n.ljust(10) + " " + eth(a))

taxi = w3.eth.contract(Web3.to_checksum_address(sys.argv[1]), abi=c["abi"]) if len(sys.argv) > 1 else deploy()
print("\nTaxiBooking contract at " + taxi.address)
while True:
    print("\n========= UrbanMove Taxi =========")
    for k, (_, label, _) in MENU.items(): print(k + ". " + label)
    print("7. Show ride and balances\n8. Run all tests\n0. Exit")
    op = input("Choose an option: ").strip()
    if op in MENU:
        name, _, default = MENU[op]
        print("Who is calling?  1 Owner  2 Passenger  3 Driver  4 Stranger")
        answer = input("Account [%d]: " % (default + 1)).strip()
        who = int(answer) - 1 if answer in ("1", "2", "3", "4") else default
        send(taxi, name, who, (input("Fare in ETH [0.05]: ").strip() or "0.05") if name == "bookRide" else "0")
    elif op == "7": show(taxi)
    elif op == "8":
        print("\n--- Running all tests on a new contract ---")
        test = deploy()
        for t in TESTS.split(","): send(test, *t.split())
        show(test)
    elif op == "0": print("Bye!"); break
    else: print("Invalid option")
