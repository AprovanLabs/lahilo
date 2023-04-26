.PHONY: lxml
lxml:
	( \
		docker run \
			-v "${PWD}":/var/task \
			"lambci/lambda:build-python3.8" \
			/bin/sh -c "pip install -r lxml/requirements.txt -t python/lib/python3.8/site-packages/; exit" \
	)
	zip -9 -r lxml.zip python
	rm -rf python
