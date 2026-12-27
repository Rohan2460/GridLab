read -p "Delete database y/n ? " -r 
echo 

if [[ "$REPLY" == "y" ]]; then
    echo "deleting database"
    rm database.db

    read -p "Press enter after running fastapi"
    echo
    python -m tests.db

else 
    echo "Exiting"

fi

